"""Assemble approved local clips with FFmpeg. Checkpoints survive worker restarts."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess


def run(*args):
    return subprocess.check_output(args, text=True, stderr=subprocess.PIPE)


def digest(file):
    with file.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def media(file):
    return json.loads(run('ffprobe', '-v', 'error', '-show_streams',
                          '-show_format', '-of', 'json', str(file)))


def render(manifest, workspace, height):
    entries = json.loads(manifest.read_text(encoding='utf-8'))
    if not isinstance(entries, list) or not 1 <= len(entries) <= 2160:
        raise ValueError('Manifest must contain an ordered list of 1–2160 local MP4 paths.')
    workspace.mkdir(parents=True, exist_ok=True)
    width = height * 16 // 9
    sources = []
    total = 0
    for name in entries:
        if not isinstance(name, str):
            raise ValueError('Each manifest entry must be a local MP4 path.')
        clip = (manifest.parent / name).resolve(strict=True)
        if not clip.is_file() or clip.suffix.lower() != '.mp4':
            raise ValueError('Each scene source must be a local MP4 file.')
        info = media(clip)
        duration = float(info['format']['duration'])
        if not 1 / 30 <= duration <= 300 or not any(s['codec_type'] == 'video' for s in info['streams']):
            raise ValueError('Each clip must contain video and last no more than five minutes.')
        frames = round(duration * 30)
        total += frames
        sources.append((clip, frames, any(s['codec_type'] == 'audio' for s in info['streams']), digest(clip)))
    if total > 10800 * 30:
        raise ValueError('Film duration exceeds 180 minutes.')
    if shutil.disk_usage(workspace).free < 64 * 1024**2:
        raise ValueError('Insufficient local disk space.')
    checkpoint_names = []
    for index, (clip, frames, has_audio, fingerprint) in enumerate(sources, 1):
        key = f'v1-{height}-{frames}-{fingerprint}'
        name = key + '.mp4'
        checkpoint_names.append(name)
        final = workspace / name
        if (workspace / 'PAUSE').exists():
            print('Paused. Remove the PAUSE file and rerun to resume.', flush=True)
            return
        if final.exists():
            try:
                info = media(final)
                if abs(float(info['format']['duration']) - frames / 30) < 0.08:
                    print(f'{index}/{len(sources)} cached', flush=True)
                    continue
            except (subprocess.CalledProcessError, ValueError, KeyError):
                pass
        temporary = workspace / (key + '.partial.mp4')
        args = ['ffmpeg', '-v', 'error', '-nostdin', '-y', '-protocol_whitelist', 'file', '-i', str(clip)]
        if not has_audio:
            args += ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']
        run(*args, '-map', '0:v:0', '-map', '0:a:0' if has_audio else '1:a:0',
            '-vf', f'scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,tpad=stop_mode=clone:stop_duration=1,format=yuv420p',
            '-af', 'aresample=48000:async=1:first_pts=0,apad',
            '-t', f'{frames / 30:.6f}', '-c:v', 'libx264', '-preset', 'veryfast',
            '-threads', '2', '-c:a', 'aac', '-ar', '48000', '-ac', '2', str(temporary))
        if digest(clip) != fingerprint:
            temporary.unlink(missing_ok=True)
            raise ValueError('A source clip changed during rendering.')
        temporary.replace(final)
        print(f'{index}/{len(sources)} rendered', flush=True)

    playlist = workspace / 'film.ffconcat'
    playlist.write_text('ffconcat version 1.0\n' + ''.join(
        f'file {name}\nduration {source[1] / 30:.9f}\n'
        for name, source in zip(checkpoint_names, sources)), encoding='ascii')
    temporary = workspace / 'film.partial.mp4'
    run('ffmpeg', '-v', 'error', '-nostdin', '-y', '-f', 'concat', '-safe', '1', '-i', str(playlist),
        '-map', '0:v:0', '-map', '0:a:0', '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1:LRA=11,aresample=48000',
        '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-t', f'{total / 30:.6f}',
        '-movflags', '+faststart', str(temporary))
    info = media(temporary)
    streams = {s['codec_type']: s for s in info['streams']}
    if (streams.get('video', {}).get('codec_name') != 'h264'
            or streams.get('audio', {}).get('codec_name') != 'aac'
            or streams['audio'].get('sample_rate') != '48000'
            or abs(float(info['format']['duration']) - total / 30) > 0.2):
        raise ValueError('Final MP4 stream or duration verification failed.')
    temporary.replace(workspace / 'film.mp4')
    print(workspace / 'film.mp4')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('workspace', type=Path, help='Dedicated output/checkpoint directory for this film')
    parser.add_argument('--height', type=int, choices=[720, 1080, 2160], default=720)
    args = parser.parse_args()
    try:
        render(args.manifest.resolve(), args.workspace.resolve(), args.height)
    except subprocess.CalledProcessError as error:
        parser.exit(1, str(error.stderr or error) + '\n')
    except (ValueError, OSError, KeyError) as error:
        parser.exit(1, str(error) + '\n')

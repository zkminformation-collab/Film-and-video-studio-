import React, { useEffect, useRef, useState } from 'react';
import { LoadingManager, Box3, Vector3, WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Mesh, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export default function ModelStill({ url, add }: { url: string; add: (image: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('Loading…');
  useEffect(() => {
    let disposed = false;
    const scene = new Scene();
    const camera = new PerspectiveCamera(36, 1, 0.01, 1000);
    let controls: OrbitControls | undefined;
    let renderer: WebGLRenderer | undefined;
    const draw = () => renderer?.render(scene, camera);
    function release() {
      scene.traverse(obj => {
        if (!(obj instanceof Mesh)) return;
        obj.geometry.dispose();
        for (const mat of [obj.material].flat()) {
          for (const value of Object.values(mat)) if (value instanceof Texture) value.dispose();
          mat.dispose();
        }
      });
    }
    async function load() {
      const manager = new LoadingManager();
      const ready = new Promise<void>(resolve => { manager.onLoad = resolve; });
      if (url.endsWith('.fbx')) {
        manager.setURLModifier(path => /\.png$/i.test(path)
          ? url.slice(0, url.lastIndexOf('/')+1)+'Textures/'+path.split(/[\\/]/).pop()
          : path);
      }
      const model = url.endsWith('.fbx') ? await new FBXLoader(manager).loadAsync(url) : (await new GLTFLoader(manager).loadAsync(url)).scene;
      await ready;
      scene.add(model);
      if (disposed) return release();
      const box = new Box3().setFromObject(model);
      const radius = box.getSize(new Vector3()).length()/2;
      if (!Number.isFinite(radius) || !radius) throw Error('Empty model');
      const center = box.getCenter(new Vector3());
      camera.near = radius/100;
      camera.far = radius*100;
      camera.position.copy(center).add(new Vector3(2.3,1.8,2.6).multiplyScalar(radius));
      camera.updateProjectionMatrix();
      renderer = new WebGLRenderer({ canvas: canvas.current!, alpha:true, antialias:true, preserveDrawingBuffer:true });
      renderer.setSize(1024,1024,false);
      const sun = new DirectionalLight(0xffffff, 2);
      sun.position.set(3,5,4);
      scene.add(sun, new HemisphereLight(0xffffff,0xbbccee,1.7));
      controls = new OrbitControls(camera,canvas.current!);
      controls.target.copy(center);
      controls.update();
      controls.addEventListener('change', draw);
      draw();
      setStatus('');
    }
    load().catch(() => { if (!disposed) setStatus('Preview unavailable. Download the model or enable WebGL.'); });
    return () => { disposed=true; controls?.dispose(); renderer?.dispose(); release(); };
  },[url]);
  return <div>
    <canvas className="w-full max-w-64 aspect-square mx-auto" ref={canvas}/>
    {status || <button className="text-cyan-300" onClick={()=>add(canvas.current!.toDataURL('image/png'))}>+ Add current view as still</button>}
  </div>;
}

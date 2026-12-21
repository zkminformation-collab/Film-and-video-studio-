export function createProjector(){
 const surface=document.createElement('canvas'),gl=surface.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true})
 if(!gl)throw Error('180° / 360° ವೀಕ್ಷಣೆಗೆ WebGL 2 ಬೇಕು.')
 const program=gl.createProgram()
 function shader(type,src){
  const obj=gl.createShader(type);gl.shaderSource(obj,'#version 300 es\n'+src);gl.compileShader(obj)
  if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error('Projection shader failed')
  gl.attachShader(program,obj);gl.deleteShader(obj)
 }
 shader(gl.VERTEX_SHADER,`void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.-1.,0.,1.);}`)
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 uniform sampler2D image,depthMap;uniform float strength;uniform vec2 dims;uniform float yaw,pitch,zoom,span,packing,encode,aspect,swap;
 out vec4 color;
 void main(){
 vec2 p=gl_FragCoord.xy/dims;
 bool tb=encode==2.||encode==5.;
 bool mono=encode==3.||encode==6.||encode==7.;
 float eye=mono?0.:(tb?step(.5,1.-p.y):step(.5,p.x));
 if(tb)p.y=fract(p.y*2.);
 else if(!mono)p.x=fract(p.x*2.);
 if(swap>.5)eye=1.-eye;
 float ratio=dims.x/dims.y*(mono?1.:(tb?2.:.5));
 const float PI=3.14159265359;
 vec3 d=normalize(vec3((2.*p.x-1.)*ratio,p.y*2.-1.,zoom));
 if(encode>0.&&encode<7.){
 float a=(p.x-.5)*PI*(encode>=4.?2.:1.),b=(p.y-.5)*PI;
 d=vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));
 if(span>0.)d=normalize(vec3(d.xy,d.z*zoom));
 }
 float y=d.y*cos(pitch)+d.z*sin(pitch);
 float z=d.z*cos(pitch)-d.y*sin(pitch);
 float lon=atan(d.x,z)+yaw;
 const float pi=3.14159265359;
 lon=mod(lon+pi,2.*pi)-pi;
 vec2 uv=vec2(.5+lon/span,.5-asin(clamp(y,-1.,1.))/pi);
 if(span<0.){
 if(d.z<=0.){color=vec4(0.,0.,0.,1.);return;}
 float tv=1.428148*min(1.,1./aspect)*zoom;
 uv=.5+.5*vec2(d.x/aspect,-d.y)/(d.z*tv);
 }
 if(encode==8.){
 uv=.5+vec2(p.x-.5,.5-p.y)*vec2(max(1.,ratio/aspect),max(1.,aspect/ratio))/zoom;
 float dist=texture(depthMap,uv).r-.5;
 uv.x+=(eye*2.-1.)*strength*dist;
 }
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){color=vec4(0.,0.,0.,1.);return;}
 vec2 pad=.5/vec2(textureSize(image,0));
 if(packing==1.)uv.x=clamp((eye+uv.x)*.5,eye*.5+pad.x,(eye+1.)*.5-pad.x);
 if(packing==2.)uv.y=clamp((eye+uv.y)*.5,eye*.5+pad.y,(eye+1.)*.5-pad.y);
 color=texture(image,uv);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Projection unavailable')
 gl.useProgram(program)
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex)
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR)
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
 const loc=n=>gl.getUniformLocation(program,n)
 const depth=gl.createTexture()
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth)
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR)
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([128]))
 gl.uniform1i(loc('depthMap'),1);gl.activeTexture(gl.TEXTURE0)
 return (image,ctx,settings)=>{
  const {width:w,height:h}=ctx.canvas
  if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;gl.viewport(0,0,w,h)}
  if(gl.isContextLost())throw Error('WebGL ಸಂಪರ್ಕ ಕಡಿತವಾಗಿದೆ.')
  gl.uniform2f(loc('dims'),w,h)
  if(settings.depth){
   const {W,H,data}=settings.depth
   gl.activeTexture(gl.TEXTURE1)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,W,H,0,gl.RED,gl.UNSIGNED_BYTE,data)
   gl.activeTexture(gl.TEXTURE0)
  }
  gl.uniform1f(loc('strength'),settings.depth?settings.strength:0)
  const m=settings.mode,packing=m.endsWith('sbs')||m==='half'?1:m.endsWith('tb')?2:0
  const aspect=(image.videoWidth||image.width)/(image.videoHeight||image.height)*(m==='half'?1:[1,.5,2][packing])
  for(const [n,v] of Object.entries({yaw:settings.yaw*Math.PI/180,pitch:settings.pitch*Math.PI/180,zoom:settings.zoom,span:parseInt(m)*Math.PI/180||-1,packing,aspect,swap:+settings.swap,encode:({sbs:0,'180sbs':1,'180tb':2,'180':3,'360sbs':4,'360tb':5,'360':6,normal:7,pov:7,ai:8})[settings.format]}))gl.uniform1f(loc(n),v)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
  if(gl.getError()!==gl.NO_ERROR)throw Error('ಪನೋರಮಾ ಗಾತ್ರಕ್ಕೆ ಸಾಧನದ ಬೆಂಬಲ ಇಲ್ಲ.')
  gl.drawArrays(gl.TRIANGLES,0,3);ctx.drawImage(surface,0,0)
 }
}

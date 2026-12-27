export const HEAD = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;`;
export const VERTEX = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
/** From the canvas to the space of the text layer. */
const SPACE = `uniform vec4 space;vec2 place(vec2 u){return vec2(u.x,1.-u.y)*space.xy+space.zw;}`;
/** A mask with a soft edge. After Effects spreads a feather of 189 over 0.87 x 189 pixels on both sides of the line: measured. */
const MASK = `uniform vec2 quad[4];uniform float feather;
float soft(float d){float u=clamp(d/max(feather*.87,.5),-1.,1.);return u<0.?.5*(1.+u)*(1.+u):1.-.5*(1.-u)*(1.-u);}
float side(vec2 a,vec2 b,vec2 p){vec2 e=normalize(b-a);return e.x*(p.y-a.y)-e.y*(p.x-a.x);}
float mask(vec2 p){return clamp(soft(-side(quad[1],quad[2],p))+soft(side(quad[0],quad[3],p))-1.,0.,1.);}`;
const blur = (kind, part) => `${HEAD}${SPACE}uniform sampler2D source;uniform vec2 dir;uniform vec3 points[4];uniform float reach;
void main(){
  vec2 c=place(uv);float w=0.,l=0.;
  for(int i=0;i<4;i++){vec2 d=c-points[i].xy;float k=1./(pow(dot(d,d)+1.,.81));w+=k;l+=k*points[i].z;}
  float r=reach*l/w,sigma=sqrt(r*(r+1.)),n=1.;${kind} s=texture(source,uv)${part};
  if(sigma>.2){
    float gap=max(1.,sigma*2.7/22.);
    for(int i=1;i<=22;i++){float x=float(i)*gap;float k=exp(-.5*x*x/(sigma*sigma));if(k<.02)break;s+=k*(texture(source,uv+dir*x)${part}+texture(source,uv-dir*x)${part});n+=2.*k;}
  }
  o=vec4(s/n);
}`;
export const SHADERS = {
    /** The words, cut out by the moving band. */
    band: `${HEAD}${SPACE}${MASK}uniform sampler2D words;void main(){o=vec4(texture(words,uv).r*mask(place(uv)));}`,
    /** The same for emoji: their own colours, without the letters around them. */
    bandOwn: `${HEAD}${SPACE}${MASK}uniform sampler2D words,own;void main(){vec4 e=texture(own,uv);e.a=max(e.a-texture(words,uv).r,0.);o=e*mask(place(uv));}`,
    /**
     * Compound Blur: every place has its own amount, from a gradient between four points. Three box blurs in After Effects
     * are one bell curve here. Runs once across, once down.
     */
    blur: blur('float', '.r'),
    blurOwn: blur('vec4', ''),
    /** Colorama: brightness picks a colour. Linear Color Key: black becomes clear, with a soft start. */
    color: `${HEAD}uniform sampler2D source;uniform vec4 stops[8];uniform int count;uniform float key;
void main(){
  float v=texture(source,uv).r;vec3 c=stops[0].rgb;
  for(int i=1;i<count;i++)c=mix(c,stops[i].rgb,clamp((v-stops[i-1].a)/max(stops[i].a-stops[i-1].a,1e-4),0.,1.));
  float a=clamp(distance(c,stops[0].rgb)/(5.54*max(key,1e-3)),0.,1.);o=vec4(c*a,a);
}`,
    linear: `${HEAD}uniform sampler2D source,own;uniform float gamma,has;void main(){vec3 c=texture(source,uv).rgb;if(has>0.){vec4 e=texture(own,uv);c=c*(1.-e.a)+e.rgb*has;}o=vec4(pow(max(c,0.),vec3(gamma)),1.);}`,
    down: `${HEAD}uniform sampler2D source;uniform vec2 texel;vec3 s(float x,float y){return texture(source,uv+texel*vec2(x,y)).rgb;}
void main(){
  vec3 c=s(0.,0.)*.125;c+=(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125;c+=(s(0.,-2.)+s(-2.,0.)+s(2.,0.)+s(0.,2.))*.0625;
  c+=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125;o=vec4(c,1.);
}`,
    up: `${HEAD}uniform sampler2D source,wide;uniform vec2 texel;uniform vec2 weight;vec3 s(float x,float y){return texture(wide,uv+texel*vec2(x,y)).rgb;}
void main(){
  vec3 c=s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.);
  o=vec4(texture(source,uv).rgb*weight.x+c/16.*weight.y,1.);
}`,
    /** White words below, the coloured band and its glow on top. Emoji come last, so the light never changes their colours. */
    final: `${HEAD}${SPACE}${MASK}uniform sampler2D words,color,glow;uniform float exposure,gamma;uniform vec3 ink;uniform vec4 back;uniform sampler2D wall;uniform vec2 crop;uniform sampler2D own,ownSoft;uniform float has;uniform vec3 shine;uniform vec2 dust;
float speck(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  float b=texture(words,uv).r*mask(place(uv));vec4 k=texture(color,uv);
  vec3 g=min(pow(max(texture(glow,uv).rgb*exposure,0.),vec3(1./gamma)),1.);
  vec4 behind=back;
  if(shine.x>.5){vec3 t=texture(wall,(uv-.5)*crop+.5).rgb;
    if(dust.x>0.){vec2 q=floor(gl_FragCoord.xy/dust.y);float n=mix(.5,.5*(speck(q)+speck(q+vec2(37.,71.))),dust.x);t=mix(2.*t*n,1.-2.*(1.-t)*(1.-n),step(.5,t));} // like an overlay layer
    behind=vec4(t*(shine.y+g*shine.z),1.);} // the light falls on what is behind the words
  vec3 light=1.-(1.-k.rgb)*(1.-g);float a=1.-(1.-k.a)*(1.-max(g.r,max(g.g,g.b)));
  vec3 rgb=light+(ink*b+behind.rgb*behind.a*(1.-b))*(1.-a);float cover=a+(b+behind.a*(1.-b))*(1.-a);
  if(has>0.){vec4 e=texture(own,uv);e.a=max(e.a-texture(words,uv).r,0.);e*=mask(place(uv));vec4 m=texture(ownSoft,uv);e=m+e*(1.-m.a);rgb=e.rgb+rgb*(1.-e.a);cover=e.a+cover*(1.-e.a);}
  o=vec4(clamp(rgb+(grain(gl_FragCoord.xy)-.5)/255.*cover,0.,1.),cover);
}`,
};

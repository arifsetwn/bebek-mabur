// Artwork and palette are in display space. All coordinates run top to bottom.
export const landscapeShader = /*glsl*/ `
uniform sampler2D terrain,cloud;
uniform float clock,day,aspect;
varying vec2 pos;

float bell(float a){return exp(-a*a);}
vec3 bank(vec3 sky,vec2 p,float x,float y,float width,float opacity,vec3 tint){
 float h=width*1.777/3.;
 vec2 uv=vec2(fract((p.x-x)/1.65)*1.65/width, .5-(p.y-y)/h);
 if(uv.x>1.||uv.y<0.||uv.y>1.)return sky;
 vec4 c=textureLod(cloud,uv,1.);
 c.a*=smoothstep(0.,.04,min(uv.x,1.-uv.x))*smoothstep(0.,.08,min(uv.y,1.-uv.y));
 return mix(sky,c.rgb*tint,c.a*opacity);
}
void main(){
 float t=clock;
 vec2 p=vec2(.5+(pos.x-.5)*min(1.,aspect/1.77683),pos.y);
 float morning=1.-smoothstep(.02,.30,day);
 float noon=bell((day-.52)*6.);
 float amber=smoothstep(.56,.81,day);
 float dusk=smoothstep(.79,1.,day);
 vec3 zenith=mix(vec3(.025,.62,.94),vec3(.23,.60,.84),morning);
 zenith=mix(zenith,vec3(.1,.46,.85),noon);
 zenith=mix(zenith,vec3(.24,.43,.72),amber);
 zenith=mix(zenith,vec3(.19,.12,.39),dusk);
 vec3 horizon=mix(vec3(.56,.92,1.),vec3(1.,.87,.67),morning);
 horizon=mix(horizon,vec3(1.,.64,.25),amber);
 horizon=mix(horizon,vec3(1.,.54,.26),dusk);
 vec3 sky=mix(zenith,horizon,smoothstep(-.08,.71,p.y));
 sky+=vec3(.22,.055,.12)*dusk*bell((p.y-.41)*6.);
 vec2 sun=vec2(.16+.67*day,.49-.34*sin(3.14159*day)+.15*day);
 vec2 ds=(p-sun)*vec2(1.777,1.);
 float r=length(ds);
 float rays=.84+.16*sin(atan(ds.y,ds.x+.00001)*14.+t*.13);
 sky+=vec3(1.,.86,.56)*(.32*exp(-r*5.)*rays+.48*exp(-r*22.));
 sky=mix(sky,vec3(1.,.98,.77),1.-smoothstep(.032,.035,r));
 vec3 light=mix(vec3(1.),vec3(1.,.77,.55),amber);
 light=mix(light,vec3(.99,.65,.60),dusk);
 sky=bank(sky,p,t*.005-.12,.655,.96,.87,light);
 sky=bank(sky,p,t*.005-.88,.64,.85,.82,light);
 sky=bank(sky,p,t*.012-.39,.517,.64,.96,light);
 sky=bank(sky,vec2(1.-p.x,p.y),-t*.012-.18,.55,.51,.97,light);
 sky=bank(sky,p,t*.019+.26,.235,.28,.46,light);
 // Volcanic plume: advect puffs up and to the right from the crater.
 vec2 q=p-vec2(.649,.595);
 if(q.x>-.025&&q.x<.23&&q.y<.02&&q.y>-.18){
 float smoke=0.;
 for(int i=0;i<10;i++){
 float age=fract(t*.096+float(i)*.1);
 vec2 center=vec2(.166*pow(age,1.4),-.124*age+.009*sin(age*12.+t)*age);
 vec2 delta=(q-center)*vec2(1.77,1.)/(.008+.041*age);
 smoke+=exp(-dot(delta,delta)*1.8)*(1.-age);
 }
 sky=mix(sky,vec3(.91,.92,.96)*light,min(.77,smoke*.84));
 }
 vec4 land=texture2D(terrain,vec2(p.x,1.-p.y));
 vec3 rgb=land.rgb;
 if(p.y>.84){
 // Blue reflected sky between the paddy dikes.
 float water=smoothstep(.015,.17,rgb.b-rgb.r)*smoothstep(.84,.9,p.y);
 float ripple=sin(443.*p.y+4.*t+sin(p.x*63.-t)*2.);
 rgb+=water*(.07*ripple+.36*pow(max(0.,ripple*sin(p.x*93.+t*2.)),8.));
 rgb=mix(rgb,horizon,.38*water*(amber+morning));
 }
 float haze=bell((p.y-.732-.014*sin(p.x*21.-t*.22))*38.)*(.55+.35*sin(p.x*16.-t*.27));
 rgb=mix(rgb,vec3(.97,.965,.88),haze*(.14+morning*.49));
 rgb*=mix(vec3(1.),vec3(1.08,.81,.53),amber);
 rgb=mix(rgb,rgb*vec3(.53,.56,.8)+vec3(.09,.025,.14),dusk);
 rgb+=vec3(.11,.055,.012)*morning;
 // A ribbon of light runs over the tips between gusts.
 float tips=smoothstep(.86,.96,p.y)*smoothstep(.07,.32,land.r-land.b);
 rgb+=vec3(.13,.104,.01)*tips*bell(3.*sin(p.x*11.-t*1.35+p.y*5.))*(1.-dusk);
 gl_FragColor=vec4(mix(sky,rgb,land.a),1.);
}`;

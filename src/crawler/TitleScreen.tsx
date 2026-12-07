import { useEffect, useRef } from 'react';

export default function TitleScreen({reduced,onStart}:{reduced:boolean;onStart:()=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null), button=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    button.current?.focus({preventScroll:true});
    const start=(event:KeyboardEvent)=>{
      if(event.repeat||event.ctrlKey||event.metaKey||event.altKey) return;
      if(event.key==='Enter'||event.code==='Space') { event.preventDefault(); onStart(); }
    };
    window.addEventListener('keydown',start);
    return ()=>window.removeEventListener('keydown',start);
  },[onStart]);

  useEffect(()=>{
    const context=canvas.current?.getContext('2d');
    if(!context) return;
    let frame=0;
    const draw=(now:number)=>{
      const t=reduced?0:now/1000, c=context;
      c.fillStyle='#06151d'; c.fillRect(0,0,400,224);
      for(let y=0;y<224;y+=16) {
        c.fillStyle=y<80?'#0b2630':y<160?'#09212b':'#071b24';
        c.fillRect(0,y,400,15);
        c.fillStyle='#12323b';
        for(let x=0;x<400;x+=67) c.fillRect(Math.round(x+Math.sin(t*.3+y)*9),y,24,1);
      }
      // Deterministic particles keep the still frame composed without random state.
      for(let i=0;i<28;i++) {
        const x=Math.round((i*83+19)%400+Math.sin(t*.5+i)*3);
        const y=Math.round((i*47+224-t*(3+i%4))%224+224)%224;
        c.strokeStyle=i%3?'#28505a':'#45717a'; c.lineWidth=1;
        c.strokeRect(x,y,i%3?1:3,i%3?1:3);
      }
      c.save(); c.translate(200,0); c.rotate(Math.sin(t*.7)*.045);
      c.fillStyle='#365155'; c.fillRect(-1,0,2,32);
      c.fillStyle='#91a18a'; c.fillRect(-3,30,6,5);
      c.fillStyle='#bda16d'; c.fillRect(-7,35,14,3); c.fillRect(-11,38,22,6);
      c.fillRect(-14,44,28,11); c.fillRect(-18,55,36,5);
      c.fillStyle='#6d735c'; c.fillRect(7,38,4,6); c.fillRect(8,44,6,11); c.fillRect(12,55,6,5);
      c.fillStyle='#e1c58c'; c.fillRect(-9,40,3,12); c.fillRect(-16,55,26,2);
      c.fillStyle='#071b24'; c.fillRect(-15,60,30,3);
      c.fillStyle='#ad9263'; c.fillRect(-2,60,4,6); c.fillRect(-4,65,8,3);
      c.restore();
      if(!reduced) frame=requestAnimationFrame(draw);
    };
    draw(0);
    return ()=>cancelAnimationFrame(frame);
  },[reduced]);

  return <main className="crawler strip-title" aria-labelledby="strip-title-heading">
    <canvas ref={canvas} className="strip-title-water" width={400} height={224} aria-hidden="true"/>
    <div className="strip-title-content">
      <h1 id="strip-title-heading">BELOW THE BELL</h1>
      <p className="strip-title-flavour">The water remembers every descent.</p>
      <button ref={button} className="primary" onClick={onStart}>Descend</button>
      <p className="strip-title-start">Press <kbd>Enter</kbd> or <kbd>Space</kbd></p>
      <ul className="strip-title-controls" aria-label="Controls">
        <li><kbd>WASD</kbd> move · click to walk in the descent room</li>
        <li><kbd>Mouse</kbd> aim · hold left click to fire</li>
        <li><kbd>Space</kbd> dodge · <kbd>Q</kbd> use item</li>
        <li><kbd>E</kbd> interact · <kbd>1 / 2</kbd> choose a mod</li>
        <li><kbd>Esc / P</kbd> pause</li>
      </ul>
    </div>
  </main>;
}

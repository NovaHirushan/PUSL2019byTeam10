import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./HeroCarousel.scss";

const Slides=[
  {Src:"/media/hero-1.jpg",Width:2400,Height:1350,Title:"AI work, done by people who've shipped it.",Sub:"Hire vetted machine-learning engineers for fixed-scope services or custom builds.",Cta:{To:"/claws",Label:"Browse Claws"},Aside:{To:"/hunts/new",Label:"Post a Hunt"}},
  {Src:"/media/hero-2.jpg",Width:2400,Height:1350,Title:"Your data stays yours.",Sub:"Sample data while they bid. Production data only after escrow and NDA.",Cta:{To:"/info/data-and-nda",Label:"See how it works"}},
  {Src:"/media/hero-3.jpg",Width:2400,Height:1350,Title:"Pay for results, not promises.",Sub:"Funds wait in escrow. You release each milestone when you approve it.",Cta:{To:"/hunts/new",Label:"Post a Hunt"}},
  {Src:"/media/hero-4.jpg",Width:2400,Height:1600,Title:"Your models are your portfolio.",Sub:"Earn your rank, keep more of every job, and get paid within days.",Cta:{To:"/join",Label:"Become a Pouncer"}},
  {Src:"/media/hero.jpg",Width:2400,Height:1600,Title:"Built for work that can't leak.",Sub:"Every file is scanned before anyone opens it.",Cta:{To:"/info/trust-and-safety",Label:"How we protect your work"}},
];

const Total=Slides.length;

const Wrap=(Index)=>(Index+Total)%Total;

const Chevron=({D})=><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={D} /></svg>;

const useReduced=()=>{
  const [Reduced,SetReduced]=useState(()=>Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  useEffect(()=>{
    const Query=window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if(!Query)return;
    const Sync=()=>SetReduced(Query.matches);
    Query.addEventListener?.("change",Sync);
    return()=>Query.removeEventListener?.("change",Sync);
  },[]);
  return Reduced;
};

const HeroCarousel=()=>{
  const RootRef=useRef(null);
  const DashRefs=useRef([]);
  const CopyId=useId();
  const Reduced=useReduced();
  const [Active,SetActive]=useState(0);
  const [Prior,SetPrior]=useState(null);
  const [Ready,SetReady]=useState(()=>new Set([0]));
  const [Hover,SetHover]=useState(false);
  const [Focus,SetFocus]=useState(false);
  const [Held,SetHeld]=useState(false);
  const Playing=!Reduced&&!Held&&!Hover&&!Focus;
  const Warm=useCallback((...Indexes)=>SetReady((Prev)=>Indexes.every((Index)=>Prev.has(Index))?Prev:new Set([...Prev,...Indexes])),[]);
  const WarmAll=()=>Warm(...Slides.map((_,Index)=>Index));
  const Go=(Index)=>{
    const Next=Wrap(Index);
    if(Next===Active)return;
    Warm(Next);
    SetPrior(Active);
    SetActive(Next);
  };
  const HandleFocus=(Event)=>{
    try{SetFocus(Event.target.matches(":focus-visible"));}catch{SetFocus(true);}
  };
  const HandleBlur=(Event)=>{
    if(!RootRef.current?.contains(Event.relatedTarget))SetFocus(false);
  };
  const HandleDashKey=(Event)=>{
    const Step={ArrowRight:1,ArrowLeft:-1}[Event.key];
    if(!Step)return;
    Event.preventDefault();
    const Next=Wrap(Active+Step);
    Go(Next);
    DashRefs.current[Next]?.focus();
  };
  return(
    <section ref={RootRef} className={`HeroCarousel${Playing?"":" Paused"}${Reduced?" Still":""}`} aria-roledescription="carousel" aria-label="Pouncers at a glance" onFocus={HandleFocus} onBlur={HandleBlur}>
      <div className="HeroMedia" aria-hidden="true">
        {Slides.map((Slide,Index)=>Ready.has(Index)&&(
          <img key={Slide.Src} className={`HeroPhoto${Index===Active?" On":Index===Prior?" Prior":""}`} src={Slide.Src} alt="" width={Slide.Width} height={Slide.Height} decoding="async" loading={Index===0?"eager":"lazy"} fetchpriority={Index===0?"high":"low"} onLoad={Index===0?WarmAll:undefined} />
        ))}
      </div>
      <button type="button" className="HeroNav Prev" onClick={()=>Go(Active-1)} aria-controls={CopyId} aria-label="Previous slide"><Chevron D="M11 4.5L6.5 9l4.5 4.5" /></button>
      <button type="button" className="HeroNav Next" onClick={()=>Go(Active+1)} aria-controls={CopyId} aria-label="Next slide"><Chevron D="M7 4.5L11.5 9 7 13.5" /></button>
      <div className="HeroFrame">
        <div className="HeroPanel" onMouseEnter={()=>SetHover(true)} onMouseLeave={()=>SetHover(false)}>
          <div className="HeroControls">
            {!Reduced&&(
              <button type="button" className="HeroToggle" onClick={()=>SetHeld((Prev)=>!Prev)} aria-label={Held?"Play slides":"Pause slides"}>
                {Held?(
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M4 2.5v9l7.5-4.5z" /></svg>
                ):(
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false"><path d="M4.5 2.5v9M9.5 2.5v9" /></svg>
                )}
              </button>
            )}
            <div className="HeroDashes" role="group" aria-label="Choose a slide">
              {Slides.map((Slide,Index)=>(
                <button key={Slide.Src} ref={(Node)=>{DashRefs.current[Index]=Node;}} type="button" className={`HeroDash${Index===Active?" On":""}`} onClick={()=>Go(Index)} onKeyDown={HandleDashKey} tabIndex={Index===Active?0:-1} aria-controls={CopyId} aria-current={Index===Active?"true":undefined} aria-label={`Slide ${Index+1} of ${Total}: ${Slide.Title}`}>
                  {Index===Active&&<span key={Active} className="HeroFill" onAnimationEnd={(Event)=>{if(Event.target===Event.currentTarget)Go(Active+1);}} />}
                </button>
              ))}
            </div>
          </div>
          <div id={CopyId} className="HeroCopy" aria-live={Playing?"off":"polite"}>
            {Slides.map((Slide,Index)=>{
              const On=Index===Active;
              const Heading=Index===0?"h1":"h2";
              return(
                <div key={Slide.Src} className={`HeroSlide${On?" On":""}`} role="group" aria-roledescription="slide" aria-label={`${Index+1} of ${Total}`} aria-hidden={!On} inert={On?undefined:""}>
                  <Heading className="HeroTitle">{Slide.Title}</Heading>
                  <p className="HeroSub">{Slide.Sub}</p>
                  <div className="HeroActions">
                    <Link to={Slide.Cta.To} className="BtnPrimary">{Slide.Cta.Label}</Link>
                    {Slide.Aside&&<Link to={Slide.Aside.To} className="HeroLink">{Slide.Aside.Label}<span aria-hidden="true"> &rarr;</span></Link>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroCarousel;

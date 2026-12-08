import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./Footer.scss";

const MobileQuery="(max-width: 720px)";

const Columns=[
  {Title:"Marketplace",Links:[{To:"/claws",Name:"Browse Claws"},{To:"/hunts/new",Name:"Post a Hunt"},{To:"/info/how-escrow-works",Name:"How escrow works"},{To:"/info/pricing-and-fees",Name:"Pricing and fees"}]},
  {Title:"For Pouncers",Links:[{To:"/register?role=pouncer",Name:"Become a Pouncer"},{To:"/info/merit-ranks",Name:"Merit Ranks"},{To:"/info/hunt-trophies",Name:"Hunt Trophies"},{To:"/info/payouts",Name:"Payouts"}]},
  {Title:"Trust",Links:[{To:"/info/trust-and-safety",Name:"Trust and Safety"},{To:"/info/off-platform-policy",Name:"Off-platform policy"},{To:"/info/dispute-resolution",Name:"Dispute resolution"},{To:"/info/data-and-nda",Name:"Data and NDA handling"}]},
  {Title:"Company",Links:[{To:"/info/about",Name:"About"},{To:"/info/help",Name:"Help Center"},{To:"/info/contact",Name:"Contact"}]},
];

const Legal=[{To:"/info/terms",Name:"Terms"},{To:"/info/privacy",Name:"Privacy"},{To:"/info/cookies",Name:"Cookies"}];

const Socials=[
  {Name:"LinkedIn",Href:"https://novahirushan.netlify.app/",Icon:<><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></>},
  {Name:"GitHub",Href:"https://novahirushan.netlify.app/",Icon:<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />},
  {Name:"X",Href:"https://novahirushan.netlify.app/",Icon:<><path d="M4 4h4.5L20 20h-4.5z" /><path d="M20 4l-6.6 7.2M4 20l6.6-7.2" /></>},
];

const useIsMobile=()=>{
  const [Mobile,SetMobile]=useState(()=>Boolean(window.matchMedia?.(MobileQuery).matches));
  useEffect(()=>{
    const Query=window.matchMedia?.(MobileQuery);
    if(!Query)return;
    const Sync=()=>SetMobile(Query.matches);
    Sync();
    Query.addEventListener("change",Sync);
    return()=>Query.removeEventListener("change",Sync);
  },[]);
  return Mobile;
};

const FooterColumn=({Title,Links,Mobile})=>{
  const [Open,SetOpen]=useState(false);
  const Id=`FooterCol${Title.replace(/\W/g,"")}`;
  const Expanded=!Mobile||Open;
  return(
    <div className={`FooterCol${Expanded?" Open":""}`}>
      <h2 className="FooterColTitle">
        {Mobile?(
          <button type="button" aria-expanded={Open} aria-controls={Id} onClick={()=>SetOpen((Prev)=>!Prev)}>
            {Title}
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M3 4.5l3 3 3-3" /></svg>
          </button>
        ):Title}
      </h2>
      <ul id={Id} hidden={!Expanded}>
        {Links.map(({To,Name})=><li key={To}><Link to={To}>{Name}</Link></li>)}
      </ul>
    </div>
  );
};

const Footer=()=>{
  const [LogoVisible,SetLogoVisible]=useState(true);
  const Mobile=useIsMobile();
  return(
    <footer className="Footer">
      <div className="FooterInner">
        <div className="FooterTop">
          <div className="FooterBrand">
            <Link to="/" className="FooterMark" aria-label="Pouncers home">
              {LogoVisible?<img src="/media/logo.png" alt="Pouncers" width={160} loading="lazy" decoding="async" onError={()=>SetLogoVisible(false)} />:<span>Pouncers</span>}
            </Link>
            <p>The marketplace for applied AI work.</p>
          </div>
          <div className="FooterFollow">
          <span id="FooterSocialLabel">Sync with us:</span>
          <ul className="FooterSocial" aria-labelledby="FooterSocialLabel">
            {Socials.map(({Name,Href,Icon})=>(
              <li key={Name}>
                <a href={Href} target="_blank" rel="noopener noreferrer" aria-label={`${Name} (opens in a new tab)`} title={Name}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{Icon}</svg>
                </a>
              </li>
            ))}
          </ul>
          </div>
        </div>
        <nav className={`FooterGrid${Mobile?" Accordion":""}`} aria-label="Footer">
          {Columns.map(({Title,Links})=><FooterColumn key={Title} Title={Title} Links={Links} Mobile={Mobile} />)}
        </nav>
        <div className="FooterBottom">
          <small>&copy; 2026 Pouncers.com | Team 10, NSBM+PlymUni'28</small>
          <nav aria-label="Legal">
            {Legal.map(({To,Name})=><Link key={To} to={To}>{Name}</Link>)}
          </nav>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

import { useEffect } from "react";
import { Link } from "react-router-dom";
import "./Guide.scss";

const Arrow=()=><span aria-hidden="true"> &rarr;</span>;

const Shell=({Title,Sub,children})=>{
  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);
  return(
    <div className="Guide">
      <header className="GuideHead">
        <div className="GuideInner">
          <h1>{Title}</h1>
          {Sub&&<p>{Sub}</p>}
        </div>
      </header>
      {children}
    </div>
  );
};

const Points=({Items,Numbered})=>(
  <section className="GuideBody">
    <div className="GuideInner">
      <ol className={`GuidePoints${Numbered?" Numbered":""}`}>
        {Items.map(({Title,Desc},Index)=>(
          <li key={Title}>
            {Numbered&&<span className="GuideNo" aria-hidden="true">{String(Index+1).padStart(2,"0")}</span>}
            <h2>{Title}</h2>
            {Desc&&<p>{Desc}</p>}
          </li>
        ))}
      </ol>
    </div>
  </section>
);

const Band=({Title,To,Label,Aside})=>(
  <section className="GuideBand">
    <div className="GuideInner GuideBandInner">
      <h2>{Title}</h2>
      <div className="GuideActions">
        <Link to={To} className="BtnPrimary">{Label}</Link>
        {Aside&&<Link to={Aside.To} className="GuideLink">{Aside.Label}<Arrow /></Link>}
      </div>
    </div>
  </section>
);

export const HowItWorks=()=>(
  <Shell Title="Three steps. No surprises.">
    <Points Numbered Items={[
      {Title:"Post or order",Desc:"Describe your problem or pick a ready-made Claw."},
      {Title:"Fund escrow",Desc:"Your money waits safely. Nobody gets paid until you approve."},
      {Title:"Approve and release",Desc:"Review each milestone, release payment, rate the work."},
    ]} />
    <section className="GuideBody Alt">
      <div className="GuideInner GuideSplit">
        <h2>Built for work that can't leak.</h2>
        <div>
          <p>Every file is scanned before anyone opens it. Contact details shared in chat are blocked before delivery. Disputes go to a real person, not a bot.</p>
          <Link to="/info/trust-and-safety" className="GuideLink">How we protect your work<Arrow /></Link>
        </div>
      </div>
    </section>
    <Band Title="The problem's posted. The talent's waiting." To="/hunts/new" Label="Post a Hunt" Aside={{To:"/claws",Label:"Browse Claws"}} />
  </Shell>
);

export const ForPouncers=()=>(
  <Shell Title="Get paid for the models you're proud of.">
    <Points Items={[
      {Title:"Keep 90% to 92% of labor, plus 100% of compute."},
      {Title:"Rank up from Scout to Apex Pouncer as your record grows."},
      {Title:"Paid within 3 to 7 days of approval."},
    ]} />
    <Band Title="Your models are your portfolio." To="/join" Label="Apply as a Pouncer" Aside={{To:"/hunts",Label:"Open Hunts"}} />
  </Shell>
);

export const Teams=()=>(
  <Shell Title="Teams" Sub="Buy as an organization. Decide who can spend, and how much.">
    <Points Items={[
      {Title:"One owner, plus buyers and viewers.",Desc:"Each organization has exactly one owner. Owners and buyers can post Hunts for the team. Viewers can't."},
      {Title:"A spend limit for each member.",Desc:"Give each member their own limit."},
      {Title:"An optional limit for the whole team.",Desc:"Set a team spend limit on top of member limits."},
    ]} />
    <Band Title="The problem's posted. The talent's waiting." To="/hunts/new" Label="Post a Hunt" Aside={{To:"/claws",Label:"Browse Claws"}} />
  </Shell>
);

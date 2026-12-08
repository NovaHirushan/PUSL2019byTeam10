import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { axiosFetch } from "../../utils";
import { ClawCard } from "../../components";
import Carousel from "../../components/ui/Carousel";
import HeroCarousel from "../../components/ui/HeroCarousel";
import "./Home.scss";

const Domains=[
  {Code:"GENAI",Name:"Generative AI",Desc:"RAG systems and fine-tuned models that hold up in production."},
  {Code:"ML",Name:"Machine Learning",Desc:"Forecasts and scoring models measured against a real baseline."},
  {Code:"NLP",Name:"Natural Language",Desc:"Extraction, search and classification over messy text."},
  {Code:"CV",Name:"Computer Vision",Desc:"Detection, inspection and OCR tuned for real cameras."},
  {Code:"DL",Name:"Deep Learning",Desc:"Custom architectures, trained and profiled to budget."},
  {Code:"DA",Name:"Data Analytics",Desc:"Cohorts, experiments and dashboards your finance team trusts."},
];

const Steps=[
  {No:"01",Title:"Post or order",Desc:"Order a Claw at a fixed package price, or post a Hunt and choose the best Proposal."},
  {No:"02",Title:"Funds held in escrow",Desc:"You fund the Engagement before work starts. A 5% trust fee on labor; compute passes through with no fee."},
  {No:"03",Title:"Approve and release",Desc:"Review each milestone on your own data. Approve it, and that payment is released to the Pouncer."},
];

const Count=(Value)=>Number(Value||0).toLocaleString("en-US");

const Arrow=()=><span aria-hidden="true"> &rarr;</span>;

const LoadAlert=({Label,Query})=>(
  <div className="Alert" role="alert">
    <span>{Label} could not load. {Query.error?.CleanMessage||"Try again in a moment."}</span>
    <button type="button" className="BtnSecondary" onClick={()=>Query.refetch()} disabled={Query.isFetching}>{Query.isFetching?"Retrying...":"Retry"}</button>
  </div>
);

const ProofStrip=()=>{
  const StatsQuery=useQuery({queryKey:["platform-stats"],retry:1,staleTime:300000,queryFn:async()=>{
    const {data}=await axiosFetch.get("/stats");
    if(!data?.Stats)throw new Error("Platform stats are unavailable.");
    return data.Stats;
  }});
  const Stats=StatsQuery.data;
  if(StatsQuery.isError||(StatsQuery.isSuccess&&Stats.AvgClientRating==null))return null;
  const Figures=[
    {Label:"Pouncers verified",Value:Count(Stats?.VerifiedPouncers)},
    {Label:"Claws live",Value:Count(Stats?.LiveClaws)},
    {Label:"Hunts delivered",Value:Count(Stats?.HuntsDelivered)},
    {Label:"Average client rating",Value:Number(Stats?.AvgClientRating).toFixed(2)},
  ];
  return(
    <section className="Proof" aria-label="Pouncers in numbers">
      <div className="HomeInner">
        <dl className="ProofGrid" aria-busy={StatsQuery.isLoading}>
          {Figures.map(({Label,Value})=>(
            <div key={Label}>
              <dt>{Label}</dt>
              <dd>{StatsQuery.isLoading?<span className="Skeleton ProofSkeleton" />:Value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
};

const Home=()=>{
  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);
  const TaxonomyQuery=useQuery({queryKey:["taxonomy"],retry:1,staleTime:600000,queryFn:async()=>{
    const {data}=await axiosFetch.get("/taxonomy");
    return data;
  }});
  const ClawQuery=useQuery({queryKey:["home-claws"],retry:1,queryFn:async()=>{
    const {data}=await axiosFetch.get("/claws",{params:{PageSize:8}});
    return Array.isArray(data?.Claws)?data.Claws:[];
  }});
  const Named=useMemo(()=>{
    const Roots=Array.isArray(TaxonomyQuery.data?.Domains)?TaxonomyQuery.data.Domains:[];
    const ByCode=new Map(Roots.filter((Root)=>Root?.Code).map((Root)=>[String(Root.Code).toUpperCase(),Root.Name]));
    return Domains.map((Item)=>({...Item,Name:ByCode.get(Item.Code)||Item.Name}));
  },[TaxonomyQuery.data]);
  const RootCodes=useMemo(()=>{
    const Flat=Array.isArray(TaxonomyQuery.data?.Categories)?TaxonomyQuery.data.Categories:[];
    const ById=new Map(Flat.map((Item)=>[Number(Item.CategoryId),Item]));
    return new Map(Flat.map((Item)=>[Number(Item.CategoryId),String(ById.get(Number(Item.RootCategoryId))?.Code||Item.Code||"").toUpperCase()]));
  },[TaxonomyQuery.data]);
  const Claws=ClawQuery.data||[];
  return(
    <div className="Home">
      <HeroCarousel />

      <ProofStrip />

      <section className="Chapter" aria-labelledby="DomainsTitle">
        <div className="HomeInner">
          <header className="ChapterHead">
            <h2 id="DomainsTitle">Browse by domain</h2>
            <Link to="/claws" className="TextLink">All Claws<Arrow /></Link>
          </header>
          <ul className="DomainGrid">
            {Named.map(({Code,Name,Desc})=>(
              <li key={Code}>
                <Link to={`/claws?domain=${Code}`} className="DomainCell">
                  <h3>{Name}</h3>
                  <p>{Desc}</p>
                  <span className="TextLink">Explore<Arrow /></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="Chapter Alt" aria-labelledby="ClawsTitle">
        <div className="HomeInner">
          <header className="ChapterHead">
            <h2 id="ClawsTitle">Featured Claws</h2>
            <Link to="/claws" className="TextLink">See all Claws<Arrow /></Link>
          </header>
          {ClawQuery.isError&&<LoadAlert Label="Claws" Query={ClawQuery} />}
          {ClawQuery.isLoading?(
            <div className="CarouselSkeleton" aria-busy="true" aria-label="Loading Claws">
              {Array.from({length:4},(_,Index)=>(
                <div key={Index} className="Card">
                  <span className="Skeleton CarouselBannerSkeleton" />
                  <span className="Skeleton" style={{width:"50%"}} />
                  <span className="Skeleton" style={{width:"90%",height:20}} />
                </div>
              ))}
            </div>
          ):!ClawQuery.isError&&Claws.length===0?(
            <div className="EmptyState">
              <h3>No Claws yet</h3>
              <p>Pouncers have not published any Claws. Publish the first one.</p>
              <Link to="/claws/new" className="BtnPrimary">Publish a Claw</Link>
            </div>
          ):Claws.length>0&&(
            <Carousel Label="Featured Claws">
              {Claws.map((Claw)=><ClawCard key={Claw.ClawId} data={Claw} DomainCode={RootCodes.get(Number(Claw.CategoryId))||undefined} />)}
            </Carousel>
          )}
        </div>
      </section>

      <section className="Chapter" aria-labelledby="StepsTitle">
        <div className="HomeInner">
          <header className="ChapterHead">
            <h2 id="StepsTitle">How it works</h2>
          </header>
          <ol className="Steps">
            {Steps.map(({No,Title,Desc})=>(
              <li key={No}>
                <span className="StepNo" aria-hidden="true">{No}</span>
                <h3>{Title}</h3>
                <p>{Desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="Chapter Split" aria-labelledby="TrustTitle">
        <div className="HomeInner SplitInner">
          <img className="SplitImage" src="/media/hero.jpg" alt="" loading="lazy" decoding="async" width={2400} height={1600} />
          <div className="SplitCopy">
            <h2 id="TrustTitle">Nobody gets paid for a promise.</h2>
            <p>Every payment waits in escrow until you approve the milestone. Every uploaded file is scanned, and only clean files can be downloaded or delivered. Messages that try to take a deal off the platform are stopped and reviewed.</p>
            <Link to="/info/trust-and-safety" className="TextLink">How we keep work safe<Arrow /></Link>
          </div>
        </div>
      </section>

      <section className="Closing" aria-labelledby="ClosingTitle">
        <div className="HomeInner ClosingInner">
          <h2 id="ClosingTitle">Your next AI build starts with a Hunt.</h2>
          <Link to="/hunts/new" className="BtnPrimary">Post a Hunt</Link>
        </div>
      </section>
    </div>
  );
};

export default Home;

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { axiosFetch } from "../../utils";
import "./Home.scss";

const AiDomains=[
  {Code:"GENAI",Name:"Generative AI & Agents",Desc:"RAG pipelines, fine-tuning & multi-agent workflows"},
  {Code:"ML",Name:"Machine Learning",Desc:"Predictive modeling, tabular pipelines & MLOps"},
  {Code:"DL",Name:"Deep Learning",Desc:"Custom PyTorch architectures & neural optimization"},
  {Code:"NLP",Name:"Natural Language",Desc:"Semantic search, NER & domain text extraction"},
  {Code:"CV",Name:"Computer Vision",Desc:"Object detection, segmentation & edge inference"},
  {Code:"DA",Name:"Data Analytics",Desc:"Warehouse modeling, BI & statistical forecasting"}
];

const TrustPillars=[
  {
    Tag:"Double-Entry Escrow",
    Title:"Labor & Compute Separation",
    Desc:"Milestone funds stay locked in SQL Server escrow with transparent GPU compute budgets until you sign off on benchmarks."
  },
  {
    Tag:"IP & NDA Protection",
    Title:"Hash-Verified Confidentiality",
    Desc:"Enforce binding digital NDAs before weights or proprietary datasets change hands, backed by SHA-256 artifact scanning."
  },
  {
    Tag:"DLP Guardrails",
    Title:"In-Platform Security",
    Desc:"Automated Data Loss Prevention monitors threads in real time so every contract, deliverable, and payout stays protected."
  }
];

const Home=()=>{
  const Navigate=useNavigate();
  const [SearchQuery,SetSearchQuery]=useState("");

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const {data:Claws=[]}=useQuery({
    queryKey:["home-featured-claws"],
    queryFn:async()=>{
      const Res=await axiosFetch.get("/claws");
      return (Res.data.Claws||[]).slice(0,4);
    }
  });

  const {data:Hunts=[]}=useQuery({
    queryKey:["home-open-hunts"],
    queryFn:async()=>{
      const Res=await axiosFetch.get("/hunts",{params:{Status:"open"}});
      return (Res.data.Hunts||[]).slice(0,3);
    }
  });

  const HandleSearch=(Event)=>{
    Event.preventDefault();
    const Trimmed=SearchQuery.trim();
    if(Trimmed){
      Navigate(`/gigs?search=${encodeURIComponent(Trimmed)}`);
    }else{
      Navigate("/gigs");
    }
  };

  return(
    <div className="pouncers-home">
      <section className="hero-section">
        <div className="hero-inner">
          <div>
            <div className="hero-pill">AI Engineering Marketplace</div>
            <h1>
              Ship production <span>AI systems</span> with vetted engineers.
            </h1>
            <p className="hero-subtitle">
              Hire specialized Pouncers through fixed-tier Claws or post custom AI Hunts with milestone escrow, compute budgeting, and digital NDAs.
            </p>

            <form className="hero-search" onSubmit={HandleSearch}>
              <input
                type="text"
                placeholder="Search RAG pipelines, fine-tuning, computer vision..."
                value={SearchQuery}
                onChange={(E)=>SetSearchQuery(E.target.value)}
              />
              <button type="submit">Search Claws</button>
            </form>

            <div className="hero-tags">
              <span>Popular:</span>
              {["GENAI","CV","NLP","ML"].map((Code)=>(
                <button key={Code} type="button" onClick={()=>Navigate(`/gigs?domain=${Code}`)}>
                  {Code}
                </button>
              ))}
              <button type="button" onClick={()=>Navigate("/hunts")}>
                Browse AI Hunts &rarr;
              </button>
            </div>
          </div>

          <div className="hero-telemetry">
            <div className="telemetry-header">
              <span>POUNCERS EXECUTION PROTOCOL</span>
              <span>ACTIVE</span>
            </div>
            <div className="telemetry-row">
              <span>Escrow Accounting</span>
              <strong>Double-Entry Ledger</strong>
            </div>
            <div className="telemetry-row">
              <span>Deliverable Integrity</span>
              <strong>SHA-256 + Malware Scan</strong>
            </div>
            <div className="telemetry-row">
              <span>Compute Billing</span>
              <strong>Isolated GPU Line-Items</strong>
            </div>
            <div className="telemetry-row">
              <span>Thread Compliance</span>
              <strong>Real-Time DLP Scanner</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="section-block">
        <div className="section-header">
          <div>
            <h2>Explore AI Engineering Domains</h2>
            <p>Filter specialized Claws and custom project briefs by technical discipline.</p>
          </div>
          <Link to="/gigs" className="btn-secondary">View All Claws</Link>
        </div>

        <div className="domains-grid">
          {AiDomains.map((Dom)=>(
            <Link key={Dom.Code} to={`/gigs?domain=${Dom.Code}`} className="card-surface domain-card">
              <span className="domain-code">{Dom.Code}</span>
              <div>
                <h3>{Dom.Name}</h3>
                <span>{Dom.Desc}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="section-block">
        <div className="section-header">
          <div>
            <h2>Featured AI Claws</h2>
            <p>Productized engineering packages with transparent 3-tier pricing.</p>
          </div>
          <Link to="/organize" className="btn-primary">Publish a Claw</Link>
        </div>

        {Claws.length===0?(
          <div className="card-surface" style={{padding:"32px",textAlign:"center"}}>
            <p style={{color:"var(--text-secondary)",marginBottom:"14px"}}>
              No Claws published yet. Be the first Pouncer to list a 3-tier AI engineering service.
            </p>
            <Link to="/organize" className="btn-primary">Create First Claw</Link>
          </div>
        ):(
          <div className="showcase-grid">
            {Claws.map((Claw)=>(
              <Link key={Claw.ClawId} to={`/gig/${Claw.ClawId}`} className="card-surface claw-card link">
                <div className="claw-cover">
                  {Claw.CoverImageUrl?(
                    <img src={Claw.CoverImageUrl} alt={Claw.Title} />
                  ):(
                    <span className="cover-placeholder">{Claw.DomainName||"AI SERVICE"}</span>
                  )}
                </div>
                <div className="claw-body">
                  <div className="claw-meta">
                    <span>{Claw.PouncerName||"Verified Pouncer"}</span>
                    <span>★ {Number(Claw.BayesianRating||5).toFixed(1)}</span>
                  </div>
                  <h3>{Claw.Title}</h3>
                </div>
                <div className="claw-footer">
                  <span>Starting at</span>
                  <strong>${Number(Claw.StartingPriceUsd||0).toFixed(0)}</strong>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="section-block">
        <div className="section-header">
          <div>
            <h2>Open AI Project Hunts</h2>
            <p>Custom enterprise briefs accepting Pouncer technical proposals.</p>
          </div>
          <Link to="/hunts" className="btn-dark">Explore All Hunts</Link>
        </div>

        {Hunts.length===0?(
          <div className="card-surface" style={{padding:"32px",textAlign:"center"}}>
            <p style={{color:"var(--text-secondary)",marginBottom:"14px"}}>
              No open AI Hunts at the moment. Post a technical spec to receive Pouncer bids.
            </p>
            <Link to="/hunts" className="btn-dark">Post an AI Hunt</Link>
          </div>
        ):(
          <div className="showcase-grid">
            {Hunts.map((Hunt)=>(
              <Link key={Hunt.ProjectId} to={`/hunts/${Hunt.ProjectId}`} className="card-surface claw-card link">
                <div className="claw-body">
                  <div className="claw-meta">
                    <span className="badge-emerald">{Hunt.DomainName||Hunt.SpecialtyName}</span>
                    <span>{Hunt.ProposalTally??0} proposals</span>
                  </div>
                  <h3>{Hunt.Title}</h3>
                  <p style={{fontSize:"13px",color:"var(--text-secondary)"}}>
                    {String(Hunt.Summary||"").slice(0,115)}{String(Hunt.Summary||"").length>115?"...":""}
                  </p>
                </div>
                <div className="claw-footer">
                  <span>Budget Range</span>
                  <strong>${Number(Hunt.BudgetMinUsd||0).toFixed(0)} – ${Number(Hunt.BudgetMaxUsd||0).toFixed(0)}</strong>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="security-band">
        <div className="security-inner">
          <h2>Built for High-Stakes AI Delivery</h2>
          <p className="security-sub">
            Every engagement runs on auditable SQL Server escrow and MongoDB technical specs.
          </p>
          <div className="pillars-grid">
            {TrustPillars.map((Pillar)=>(
              <div key={Pillar.Tag} className="pillar-card">
                <span className="pillar-tag">{Pillar.Tag}</span>
                <h3>{Pillar.Title}</h3>
                <p>{Pillar.Desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
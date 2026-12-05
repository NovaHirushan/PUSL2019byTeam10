import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import "./Add.scss";

const Add=()=>{
  const User=useRecoilValue(userState);
  const Navigate=useNavigate();
  const QueryClient=useQueryClient();

  const [SelectedDomainId,SetSelectedDomainId]=useState("");
  const [FormInput,SetFormInput]=useState({
    SpecialtyId:"",
    Title:"",
    Summary:"",
    BasicPriceUsd:"100",
    BasicComputeUsd:"0",
    BasicDays:"5",
    StandardPriceUsd:"250",
    StandardComputeUsd:"25",
    StandardDays:"10",
    PremiumPriceUsd:"500",
    PremiumComputeUsd:"50",
    PremiumDays:"21"
  });

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const {data:TaxonomyData}=useQuery({
    queryKey:["taxonomy"],
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/taxonomy");
      return data;
    },
    staleTime:5*60*1000
  });

  const Domains=TaxonomyData?.Domains||[];
  const Specialties=TaxonomyData?.Specialties||[];

  const FilteredSpecialties=useMemo(()=>{
    if(!SelectedDomainId)return Specialties;
    return Specialties.filter((S)=>String(S.DomainId)===String(SelectedDomainId));
  },[Specialties,SelectedDomainId]);

  const CreateMutation=useMutation({
    mutationFn:async(Payload)=>{
      const {data}=await axiosFetch.post("/claws",Payload);
      return data;
    },
    onSuccess:(Data)=>{
      QueryClient.invalidateQueries({queryKey:["claws"]});
      toast.success("Claw published to the Pouncers marketplace!");
      const NewClawId=Data.Claw?.ClawId;
      Navigate(NewClawId?`/gig/${NewClawId}`:"/my-gigs");
    },
    onError:(Err)=>{
      toast.error(Err.CleanMessage||"Failed to publish Claw.");
    }
  });

  const HandleChange=(Event)=>{
    const {name,value}=Event.target;
    SetFormInput((Prev)=>({...Prev,[name]:value}));
  };

  const HandleSubmit=(Event)=>{
    Event.preventDefault();
    const SpecialtyId=Number(FormInput.SpecialtyId);
    if(!SpecialtyId){
      toast.error("Please select an AI specialty.");
      return;
    }
    if(FormInput.Title.trim().length<8){
      toast.error("Title must be at least 8 characters.");
      return;
    }
    if(FormInput.Summary.trim().length<15){
      toast.error("Summary must be at least 15 characters.");
      return;
    }

    const Payload={
      SpecialtyId,
      Title:FormInput.Title.trim(),
      Summary:FormInput.Summary.trim(),
      BasicPriceUsd:Number(FormInput.BasicPriceUsd),
      BasicComputeUsd:Number(FormInput.BasicComputeUsd||0),
      BasicDays:Number(FormInput.BasicDays),
      StandardPriceUsd:Number(FormInput.StandardPriceUsd),
      StandardComputeUsd:Number(FormInput.StandardComputeUsd||0),
      StandardDays:Number(FormInput.StandardDays),
      PremiumPriceUsd:Number(FormInput.PremiumPriceUsd),
      PremiumComputeUsd:Number(FormInput.PremiumComputeUsd||0),
      PremiumDays:Number(FormInput.PremiumDays)
    };

    if(Payload.BasicPriceUsd<50||Payload.StandardPriceUsd<100||Payload.PremiumPriceUsd<200){
      toast.error("Minimum tier labor prices: Basic $50, Standard $100, Premium $200.");
      return;
    }

    CreateMutation.mutate(Payload);
  };

  if(!User?.IsPouncer){
    return(
      <div className="publish-claw-page">
        <div className="card-surface" style={{padding:"32px"}}>
          <h1>Pouncer Mode Required</h1>
          <p style={{color:"var(--text-secondary)",marginTop:"6px"}}>
            Activate your Pouncer profile from the top navigation bar before publishing AI Claws.
          </p>
        </div>
      </div>
    );
  }

  return(
    <div className="publish-claw-page">
      <div className="page-header">
        <h1>Publish a New AI Claw</h1>
        <p>Define your technical deliverables and configure transparent 3-tier labor and GPU compute pricing.</p>
      </div>

      <form className="studio-grid" onSubmit={HandleSubmit}>
        <div className="card-surface scope-card">
          <h2>Technical Scope &amp; Taxonomy</h2>

          <div className="field-group">
            <label htmlFor="Title">Claw Title (min 8 chars)</label>
            <input
              id="Title"
              name="Title"
              type="text"
              className="input-control"
              placeholder="e.g., Production Multi-Agent RAG Pipeline with Evaluation Harness"
              value={FormInput.Title}
              onChange={HandleChange}
            />
          </div>

          <div className="two-col">
            <div className="field-group">
              <label htmlFor="DomainFilter">AI Domain</label>
              <select
                id="DomainFilter"
                className="input-control"
                value={SelectedDomainId}
                onChange={(E)=>{
                  SetSelectedDomainId(E.target.value);
                  SetFormInput((Prev)=>({...Prev,SpecialtyId:""}));
                }}
              >
                <option value="">All Domains</option>
                {Domains.map((D)=>(
                  <option key={D.DomainId} value={D.DomainId}>{D.DomainName}</option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="SpecialtyId">AI Specialty (Required)</label>
              <select id="SpecialtyId" name="SpecialtyId" className="input-control" value={FormInput.SpecialtyId} onChange={HandleChange}>
                <option value="">Select Specialty...</option>
                {FilteredSpecialties.map((S)=>(
                  <option key={S.SpecialtyId} value={S.SpecialtyId}>{S.SpecialtyName}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="Summary">Architecture, Deliverables &amp; Handoff Criteria (min 15 chars)</label>
            <textarea
              id="Summary"
              name="Summary"
              rows="12"
              className="input-control"
              placeholder="Detail your model architecture, supported datasets, Docker/API deployment targets, and benchmark guarantees..."
              value={FormInput.Summary}
              onChange={HandleChange}
            ></textarea>
          </div>

          <button type="submit" className="btn-primary" style={{padding:"13px",fontSize:"15px"}} disabled={CreateMutation.isPending}>
            {CreateMutation.isPending?"Publishing Claw...":"Publish Claw to Marketplace"}
          </button>
        </div>

        <div className="tiers-stack">
          <div className="card-surface tier-box">
            <div className="tier-header">
              <h3>Basic Tier</h3>
              <span>MIN LABOR $50</span>
            </div>
            <div className="tier-inputs">
              <div>
                <label>Labor ($)</label>
                <input name="BasicPriceUsd" type="number" min={50} className="input-control" value={FormInput.BasicPriceUsd} onChange={HandleChange} />
              </div>
              <div>
                <label>Compute ($)</label>
                <input name="BasicComputeUsd" type="number" min={0} className="input-control" value={FormInput.BasicComputeUsd} onChange={HandleChange} />
              </div>
              <div>
                <label>Days (1–90)</label>
                <input name="BasicDays" type="number" min={1} max={90} className="input-control" value={FormInput.BasicDays} onChange={HandleChange} />
              </div>
            </div>
          </div>

          <div className="card-surface tier-box" style={{borderColor:"var(--brand-emerald)"}}>
            <div className="tier-header">
              <h3>Standard Tier <span className="badge-emerald" style={{marginLeft:"6px"}}>POPULAR</span></h3>
              <span>MIN LABOR $100</span>
            </div>
            <div className="tier-inputs">
              <div>
                <label>Labor ($)</label>
                <input name="StandardPriceUsd" type="number" min={100} className="input-control" value={FormInput.StandardPriceUsd} onChange={HandleChange} />
              </div>
              <div>
                <label>Compute ($)</label>
                <input name="StandardComputeUsd" type="number" min={0} className="input-control" value={FormInput.StandardComputeUsd} onChange={HandleChange} />
              </div>
              <div>
                <label>Days (1–120)</label>
                <input name="StandardDays" type="number" min={1} max={120} className="input-control" value={FormInput.StandardDays} onChange={HandleChange} />
              </div>
            </div>
          </div>

          <div className="card-surface tier-box">
            <div className="tier-header">
              <h3>Premium Tier</h3>
              <span>MIN LABOR $200</span>
            </div>
            <div className="tier-inputs">
              <div>
                <label>Labor ($)</label>
                <input name="PremiumPriceUsd" type="number" min={200} className="input-control" value={FormInput.PremiumPriceUsd} onChange={HandleChange} />
              </div>
              <div>
                <label>Compute ($)</label>
                <input name="PremiumComputeUsd" type="number" min={0} className="input-control" value={FormInput.PremiumComputeUsd} onChange={HandleChange} />
              </div>
              <div>
                <label>Days (1–180)</label>
                <input name="PremiumDays" type="number" min={1} max={180} className="input-control" value={FormInput.PremiumDays} onChange={HandleChange} />
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Add;
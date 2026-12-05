import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { GigCard, Loader } from "../../components";
import { axiosFetch } from "../../utils";
import "./Gigs.scss";

const SortLabels={
  rating:"Top Rated",
  newest:"Newest",
  price_asc:"Price: Low to High",
  price_desc:"Price: High to Low"
};

const Gigs=()=>{
  const [OpenMenu,SetOpenMenu]=useState(false);
  const [SortBy,SetSortBy]=useState("rating");
  const [SearchParams,SetSearchParams]=useSearchParams();
  const [SearchText,SetSearchText]=useState(()=>SearchParams.get("search")||"");
  const [MinInput,SetMinInput]=useState("");
  const [MaxInput,SetMaxInput]=useState("");
  const [AppliedBudget,SetAppliedBudget]=useState({Min:null,Max:null});

  const ActiveDomainCode=SearchParams.get("domain")||SearchParams.get("DomainCode")||"";
  const ActiveSpecialtyName=SearchParams.get("specialty")||"";

  useEffect(()=>{
    window.scrollTo(0,0);
  },[ActiveDomainCode]);

  useEffect(()=>{
    const UrlSearch=SearchParams.get("search");
    if(UrlSearch!==null)SetSearchText(UrlSearch);
  },[SearchParams]);

  const {data:TaxonomyData}=useQuery({
    queryKey:["taxonomy"],
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/taxonomy");
      return data;
    },
    staleTime:5*60*1000
  });

  const {isLoading,error,data:Claws=[]}=useQuery({
    queryKey:["claws",ActiveDomainCode],
    queryFn:async()=>{
      const Params=ActiveDomainCode?{DomainCode:ActiveDomainCode}:{};
      const {data}=await axiosFetch.get("/claws",{params:Params});
      return data.Claws||[];
    }
  });

  const Domains=TaxonomyData?.Domains||[];
  const Specialties=TaxonomyData?.Specialties||[];

  const ActiveDomainObj=useMemo(
    ()=>Domains.find((D)=>D.DomainCode===ActiveDomainCode)||null,
    [Domains,ActiveDomainCode]
  );

  const FilteredSpecialties=useMemo(()=>{
    if(!ActiveDomainObj)return Specialties;
    return Specialties.filter((S)=>S.DomainId===ActiveDomainObj.DomainId);
  },[Specialties,ActiveDomainObj]);

  const FilteredClaws=useMemo(()=>{
    const Query=SearchText.trim().toLowerCase();
    const Filtered=Claws.filter((Claw)=>{
      if(ActiveSpecialtyName&&Claw.SpecialtyName!==ActiveSpecialtyName)return false;
      const Price=Number(Claw.StartingPriceUsd||0);
      if(AppliedBudget.Min!==null&&Price<AppliedBudget.Min)return false;
      if(AppliedBudget.Max!==null&&Price>AppliedBudget.Max)return false;
      if(Query){
        const Haystack=`${Claw.Title} ${Claw.Summary} ${Claw.PouncerName} ${Claw.SpecialtyName}`.toLowerCase();
        if(!Haystack.includes(Query))return false;
      }
      return true;
    });

    return [...Filtered].sort((A,B)=>{
      if(SortBy==="newest")return new Date(B.CreatedAt)-new Date(A.CreatedAt);
      if(SortBy==="price_asc")return Number(A.StartingPriceUsd||0)-Number(B.StartingPriceUsd||0);
      if(SortBy==="price_desc")return Number(B.StartingPriceUsd||0)-Number(A.StartingPriceUsd||0);
      return Number(B.BayesianRating||0)-Number(A.BayesianRating||0);
    });
  },[Claws,ActiveSpecialtyName,AppliedBudget,SearchText,SortBy]);

  const HandleDomainChange=(NextDomainCode)=>{
    const Next=new URLSearchParams(SearchParams);
    Next.delete("DomainCode");
    if(NextDomainCode){
      Next.set("domain",NextDomainCode);
    }else{
      Next.delete("domain");
    }
    Next.delete("specialty");
    SetSearchParams(Next);
  };

  const HandleSpecialtyChange=(NextSpecialty)=>{
    const Next=new URLSearchParams(SearchParams);
    if(NextSpecialty){
      Next.set("specialty",NextSpecialty);
    }else{
      Next.delete("specialty");
    }
    SetSearchParams(Next);
  };

  const HandleApplyBudget=()=>{
    SetAppliedBudget({
      Min:MinInput!==""?Number(MinInput):null,
      Max:MaxInput!==""?Number(MaxInput):null
    });
  };

  const HandleClearFilters=()=>{
    SetSearchText("");
    SetMinInput("");
    SetMaxInput("");
    SetAppliedBudget({Min:null,Max:null});
    SetSearchParams({});
  };

  const PageTitle=ActiveDomainObj?ActiveDomainObj.DomainName:"All AI Claws";
  const HasActiveFilters=Boolean(
    ActiveDomainCode||ActiveSpecialtyName||SearchText||AppliedBudget.Min!==null||AppliedBudget.Max!==null
  );

  return(
    <div className="gigs-page">
      <span className="breadcrumbs">
        POUNCERS &gt; {ActiveDomainObj?ActiveDomainObj.DomainCode:"MARKETPLACE"}
        {ActiveSpecialtyName?` > ${ActiveSpecialtyName.toUpperCase()}`:""}
      </span>

      <div className="catalog-header">
        <h1>{PageTitle}</h1>
        <p>Production-ready AI engineering services, agents, and fine-tuned pipelines built by verified Pouncers.</p>
      </div>

      <div className="filter-bar">
        <div className="filter-controls">
          <select value={ActiveDomainCode} onChange={(E)=>HandleDomainChange(E.target.value)}>
            <option value="">All Domains</option>
            {Domains.map((D)=>(
              <option key={D.DomainId} value={D.DomainCode}>{D.DomainName}</option>
            ))}
          </select>

          <select value={ActiveSpecialtyName} onChange={(E)=>HandleSpecialtyChange(E.target.value)}>
            <option value="">All Specialties</option>
            {FilteredSpecialties.map((S)=>(
              <option key={S.SpecialtyId} value={S.SpecialtyName}>{S.SpecialtyName}</option>
            ))}
          </select>

          <input
            type="text"
            placeholder="Search Claws or Pouncers..."
            value={SearchText}
            onChange={(E)=>SetSearchText(E.target.value)}
          />

          <div className="budget-group">
            <span>Budget ($)</span>
            <input type="number" min={0} placeholder="Min" value={MinInput} onChange={(E)=>SetMinInput(E.target.value)} />
            <input type="number" min={0} placeholder="Max" value={MaxInput} onChange={(E)=>SetMaxInput(E.target.value)} />
            <button type="button" className="btn-primary" style={{padding:"8px 14px",fontSize:"13px"}} onClick={HandleApplyBudget}>
              Apply
            </button>
          </div>

          {HasActiveFilters&&(
            <button type="button" className="btn-secondary" style={{padding:"8px 12px",fontSize:"13px"}} onClick={HandleClearFilters}>
              Reset
            </button>
          )}
        </div>

        <div className="sort-controls">
          <span className="sort-label">Sort:</span>
          <button type="button" className="sort-trigger" onClick={()=>SetOpenMenu(!OpenMenu)}>
            <span>{SortLabels[SortBy]}</span>
            <span>&#9662;</span>
          </button>
          {OpenMenu&&(
            <div className="sort-dropdown">
              {Object.entries(SortLabels).map(([Key,Label])=>(
                <span
                  key={Key}
                  onClick={()=>{
                    SetSortBy(Key);
                    SetOpenMenu(false);
                  }}
                >
                  {Label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {isLoading?(
        <div style={{textAlign:"center",padding:"48px"}}><Loader size={45} /></div>
      ):error?(
        <div className="empty-state">{error.CleanMessage||"Failed to load Claws."}</div>
      ):FilteredClaws.length===0?(
        <div className="empty-state">No active Claws match your current filters.</div>
      ):(
        <div className="cards-grid">
          {FilteredClaws.map((Claw)=><GigCard key={Claw.ClawId} data={Claw} />)}
        </div>
      )}
    </div>
  );
};

export default Gigs;
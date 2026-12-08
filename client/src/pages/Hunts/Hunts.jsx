import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import { userState } from "../../atoms";
import { ProjectCard } from "../../components";
import { axiosFetch } from "../../utils";
import "./Hunts.scss";

const Statuses=[{Key:"open",Name:"Open"},{Key:"in_progress",Name:"In progress"},{Key:"completed",Name:"Completed"},{Key:"cancelled",Name:"Cancelled"}];
const MineStatuses=[{Key:"draft",Name:"Draft"},...Statuses];
const FilterKeys=["search","domain","category","status","page"];
const PageSize=12;
const SkeletonTally=6;

const Flatten=(Nodes,Depth=0)=>(Array.isArray(Nodes)?Nodes:[]).flatMap((Node)=>[{...Node,Indent:Depth},...Flatten(Node.Children,Depth+1)]);
const ErrorText=(Err,Fallback)=>Err?.CleanMessage||Err?.response?.data?.Error||Fallback;

const Alert=({Text,OnRetry,Busy})=>(
  <div className="HuntAlert" role="alert">
    <p>{Text}</p>
    <button type="button" className="BtnSecondary" onClick={OnRetry} disabled={Busy}>{Busy?"Retrying...":"Retry"}</button>
  </div>
);

const SkeletonGrid=()=>(
  <div className="HuntGrid" aria-busy="true" aria-label="Loading Hunts">
    {Array.from({length:SkeletonTally},(_,Idx)=>(
      <div key={Idx} className="Card SkeletonCard" aria-hidden="true">
        <span className="Skeleton SkeletonBadge" />
        <span className="Skeleton SkeletonTitle" />
        <span className="Skeleton SkeletonLine" />
        <span className="Skeleton SkeletonFacts" />
      </div>
    ))}
  </div>
);

const Hunts=()=>{
  const User=useRecoilValue(userState);
  const {pathname}=useLocation();
  const Mine=pathname.startsWith("/my-hunts");
  const IsClient=Boolean(User?.IsClient||User?.Roles?.includes("Client"));
  const [SearchParams,SetSearchParams]=useSearchParams();
  const StatusList=Mine?MineStatuses:Statuses;
  const RawStatus=SearchParams.get("status")||"";
  const Status=!Mine&&!SearchParams.has("status")?"open":StatusList.some(({Key})=>Key===RawStatus)?RawStatus:"";
  const DomainCode=(SearchParams.get("domain")||"").toUpperCase();
  const CategoryCode=(SearchParams.get("category")||"").toUpperCase();
  const UrlSearch=(SearchParams.get("search")||"").trim().slice(0,100);
  const RawPage=Number(SearchParams.get("page"));
  const Page=Number.isInteger(RawPage)&&RawPage>=1&&RawPage<=10000?RawPage:1;
  const [SearchText,SetSearchText]=useState(UrlSearch);

  useEffect(()=>SetSearchText(UrlSearch),[UrlSearch]);
  useEffect(()=>{window.scrollTo(0,0);},[Page,Mine]);

  const TaxonomyQuery=useQuery({
    queryKey:["taxonomy"],
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/taxonomy");
      return data;
    },
    staleTime:5*60*1000
  });

  const Domains=useMemo(()=>(Array.isArray(TaxonomyQuery.data?.Domains)?TaxonomyQuery.data.Domains:[]),[TaxonomyQuery.data]);
  const Domain=Domains.find((Node)=>Node.Code===DomainCode)||null;
  const Categories=useMemo(()=>Flatten(Domain?.Children),[Domain]);
  const Category=Categories.find((Node)=>Node.Code===CategoryCode)||null;
  const CategoryId=Category?.CategoryId||Domain?.CategoryId||null;

  const HuntQuery=useQuery({
    queryKey:["hunts",{Status,CategoryId,Search:UrlSearch,Mine,Page}],
    queryFn:async()=>{
      const Params={Page,PageSize};
      if(Status)Params.Status=Status;
      if(CategoryId)Params.CategoryId=CategoryId;
      if(UrlSearch)Params.Search=UrlSearch;
      if(Mine)Params.Mine=true;
      const {data}=await axiosFetch.get("/hunts",{params:Params});
      return{Hunts:Array.isArray(data?.Hunts)?data.Hunts:[],Total:Number(data?.Total)||0,HasMore:Boolean(data?.HasMore)};
    },
    enabled:(!Mine||IsClient)&&(!DomainCode||!TaxonomyQuery.isLoading),
    keepPreviousData:true
  });

  const Visible=HuntQuery.data?.Hunts||[];
  const Total=HuntQuery.data?.Total||0;
  const HasMore=Boolean(HuntQuery.data?.HasMore);
  const PageTally=Math.max(1,Math.ceil(Total/PageSize));
  const Filtered=FilterKeys.some((Key)=>Key!=="page"&&SearchParams.get(Key));
  const Busy=HuntQuery.isFetching;

  const Apply=(Changes)=>{
    const Next=new URLSearchParams(SearchParams);
    Object.entries(Changes).forEach(([Key,Val])=>{
      if(Val)Next.set(Key,String(Val));
      else Next.delete(Key);
    });
    if(!("page" in Changes))Next.delete("page");
    SetSearchParams(Next);
  };

  const ClearFilters=()=>{
    SetSearchText("");
    SetSearchParams(new URLSearchParams());
  };

  const HandleSearch=(Event)=>{
    Event.preventDefault();
    Apply({search:SearchText.trim().slice(0,100)});
  };

  const Title=Mine?"My Hunts":"Open Hunts";
  const Lead=Mine
    ?"Every Hunt you've posted, with its proposals and deadlines in one place."
    :"Real problems, real budgets. Bid on the ones you can win.";

  const RenderEmpty=()=>{
    if(Filtered)return(
      <div className="EmptyState">
        <h3>No open Hunts in this filter.</h3>
        <p>Try another domain, or publish a Claw and let clients find you.</p>
        <button type="button" className="BtnSecondary" onClick={ClearFilters}>Clear filters</button>
      </div>
    );
    if(Mine)return(
      <div className="EmptyState">
        <h3>No Hunts posted yet.</h3>
        <p>Good briefs get better proposals. Five minutes here saves a week later.</p>
        <Link to="/hunts/new" className="BtnPrimary">Post a Hunt</Link>
      </div>
    );
    return(
      <div className="EmptyState">
        <h3>No open Hunts right now.</h3>
        <p>Post a Hunt and let Pouncers come to you, or pick a ready-made Claw.</p>
        {IsClient?<Link to="/hunts/new" className="BtnPrimary">Post a Hunt</Link>:<Link to="/claws" className="BtnSecondary">Browse Claws</Link>}
      </div>
    );
  };

  const RenderBody=()=>{
    if(Mine&&!IsClient)return(
      <div className="EmptyState">
        <h3>Only clients post Hunts.</h3>
        <p>Your account doesn't have the Client role. Send a proposal on an open Hunt instead.</p>
        <Link to="/hunts" className="BtnSecondary">Browse open Hunts</Link>
      </div>
    );
    if(HuntQuery.isLoading)return <SkeletonGrid />;
    if(HuntQuery.isError&&!HuntQuery.data)return null;
    if(Visible.length===0&&Page>1)return(
      <div className="EmptyState">
        <h3>You've reached the end of the list.</h3>
        <p>Head back to the first page of results.</p>
        <button type="button" className="BtnSecondary" onClick={()=>Apply({page:""})}>Back to page 1</button>
      </div>
    );
    if(Visible.length===0)return RenderEmpty();
    return(
      <>
        <div className="HuntSummary">
          <span role="status" aria-live="polite">{Total} {Total===1?"Hunt":"Hunts"}{UrlSearch?` matching "${UrlSearch}"`:""}</span>
          {Total>PageSize?<span>Page {Page} of {PageTally}</span>:null}
        </div>
        <div className="HuntGrid" aria-busy={Busy}>
          {Visible.map((Hunt)=><ProjectCard key={Hunt.ProjectId} Hunt={Hunt} />)}
        </div>
        {(Page>1||HasMore)?(
          <nav className="HuntPager" aria-label="Hunt pages">
            <button type="button" className="BtnSecondary" onClick={()=>Apply({page:Page>2?Page-1:""})} disabled={Page<=1||Busy}>Previous</button>
            <span>Page {Page} of {PageTally}</span>
            <button type="button" className="BtnSecondary" onClick={()=>Apply({page:Page+1})} disabled={!HasMore||Busy}>Next</button>
          </nav>
        ):null}
      </>
    );
  };

  return(
    <div className="PageShell HuntsPage">
      <header className="HuntsHead">
        <div>
          <h1>{Title}</h1>
          <p>{Lead}</p>
        </div>
        {IsClient?(
          <div className="HuntsActions">
            <Link to={Mine?"/hunts":"/my-hunts"} className="BtnSecondary">{Mine?"Browse open Hunts":"My Hunts"}</Link>
            <Link to="/hunts/new" className="BtnPrimary">Post a Hunt</Link>
          </div>
        ):null}
      </header>

      {Mine&&!IsClient?null:(
        <form className="HuntFilters" onSubmit={HandleSearch} role="search" aria-label="Filter Hunts">
          <div className="Field SearchField">
            <label htmlFor="HuntSearch">Search</label>
            <div className="SearchRow">
              <input id="HuntSearch" className="Input" type="search" maxLength={100} placeholder="Title, category or Client name" value={SearchText} onChange={(Event)=>SetSearchText(Event.target.value)} />
              <button type="submit" className="BtnPrimary" disabled={Busy}>Search</button>
            </div>
          </div>
          <div className="Field">
            <label htmlFor="HuntDomain">Domain</label>
            <select id="HuntDomain" className="Select" value={Domain?.Code||""} onChange={(Event)=>Apply({domain:Event.target.value,category:""})} disabled={TaxonomyQuery.isLoading||TaxonomyQuery.isError}>
              <option value="">All domains</option>
              {Domains.map((Node)=><option key={Node.CategoryId} value={Node.Code}>{Node.Name}</option>)}
            </select>
          </div>
          <div className="Field">
            <label htmlFor="HuntCategory">Category</label>
            <select id="HuntCategory" className="Select" value={Category?.Code||""} onChange={(Event)=>Apply({category:Event.target.value})} disabled={!Domain||Categories.length===0}>
              <option value="">{Domain?`All of ${Domain.Name}`:"Pick a domain first"}</option>
              {Categories.map((Node)=><option key={Node.CategoryId} value={Node.Code}>{`${"  ".repeat(Node.Indent)}${Node.Name}`}</option>)}
            </select>
          </div>
          <div className="Field">
            <label htmlFor="HuntStatus">Status</label>
            <select id="HuntStatus" className="Select" value={Status} onChange={(Event)=>Apply({status:Event.target.value})}>
              {Mine?<option value="">All statuses</option>:null}
              {StatusList.map(({Key,Name})=><option key={Key} value={Key}>{Name}</option>)}
            </select>
          </div>
          <button type="button" className="BtnText" onClick={ClearFilters} disabled={!Filtered}>Clear</button>
        </form>
      )}

      {TaxonomyQuery.isError?<Alert Text={ErrorText(TaxonomyQuery.error,"Domain filters didn't load. Try again in a moment.")} OnRetry={()=>TaxonomyQuery.refetch()} Busy={TaxonomyQuery.isFetching} />:null}
      {HuntQuery.isError?<Alert Text={ErrorText(HuntQuery.error,"Something went wrong on our side. Try again in a moment.")} OnRetry={()=>HuntQuery.refetch()} Busy={Busy} />:null}

      {RenderBody()}
    </div>
  );
};

export default Hunts;

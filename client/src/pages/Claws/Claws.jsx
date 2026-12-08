import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ClawCard } from "../../components";
import { axiosFetch } from "../../utils";
import "./Claws.scss";

const PageSize=24;
const Sorts=[
  {Key:"rating",Name:"Top rated"},
  {Key:"newest",Name:"Newest"},
  {Key:"price_asc",Name:"Price, low to high"},
  {Key:"price_desc",Name:"Price, high to low"},
];
const FilterKeys=["search","domain","category","min","max","sort"];
const PricePattern=/^\d{1,10}(\.\d{1,2})?$/;

const ReadPrice=(Raw)=>(Raw&&PricePattern.test(Raw.trim())?Raw.trim():null);

const Claws=()=>{
  const [SearchParams,SetSearchParams]=useSearchParams();
  const UrlSearch=(SearchParams.get("search")||"").trim().slice(0,100);
  const DomainCode=(SearchParams.get("domain")||"").toUpperCase();
  const CategoryCode=(SearchParams.get("category")||"").toUpperCase();
  const MinPrice=ReadPrice(SearchParams.get("min"));
  const MaxPrice=ReadPrice(SearchParams.get("max"));
  const SortKey=Sorts.some(({Key})=>Key===SearchParams.get("sort"))?SearchParams.get("sort"):"rating";
  const [SearchText,SetSearchText]=useState(UrlSearch);
  const [MinDraft,SetMinDraft]=useState(MinPrice??"");
  const [MaxDraft,SetMaxDraft]=useState(MaxPrice??"");
  const [PriceError,SetPriceError]=useState("");
  const SearchTimer=useRef(null);

  useEffect(()=>SetSearchText(UrlSearch),[UrlSearch]);
  useEffect(()=>{
    SetMinDraft(MinPrice??"");
    SetMaxDraft(MaxPrice??"");
  },[MinPrice,MaxPrice]);
  useEffect(()=>()=>clearTimeout(SearchTimer.current),[]);
  useEffect(()=>{
    window.scrollTo(0,0);
  },[DomainCode]);

  const TaxonomyQuery=useQuery({
    queryKey:["taxonomy"],
    staleTime:10*60*1000,
    retry:1,
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/taxonomy");
      return data;
    }
  });

  const Domains=Array.isArray(TaxonomyQuery.data?.Domains)?TaxonomyQuery.data.Domains:[];
  const Domain=Domains.find(({Code})=>Code===DomainCode)||null;
  const Subcategories=Domain?.Children||[];
  const Category=Subcategories.find(({Code})=>Code===CategoryCode)||null;
  const CategoryId=Category?.CategoryId??Domain?.CategoryId??null;
  const WaitingForTaxonomy=Boolean(DomainCode||CategoryCode)&&TaxonomyQuery.isLoading;

  const Filters=useMemo(()=>({CategoryId,Search:UrlSearch||null,MinPrice,MaxPrice,Sort:SortKey}),[CategoryId,UrlSearch,MinPrice,MaxPrice,SortKey]);

  const ClawQuery=useInfiniteQuery({
    queryKey:["claws-catalog",Filters],
    enabled:!WaitingForTaxonomy,
    keepPreviousData:true,
    retry:1,
    queryFn:async({pageParam=1})=>{
      const Params={Page:pageParam,PageSize,Sort:Filters.Sort};
      if(Filters.CategoryId)Params.CategoryId=Filters.CategoryId;
      if(Filters.Search)Params.Search=Filters.Search;
      if(Filters.MinPrice!==null)Params.MinPrice=Filters.MinPrice;
      if(Filters.MaxPrice!==null)Params.MaxPrice=Filters.MaxPrice;
      const {data}=await axiosFetch.get("/claws",{params:Params});
      return {Claws:Array.isArray(data?.Claws)?data.Claws:[],Page:pageParam,Total:Number(data?.Total||0),HasMore:Boolean(data?.HasMore)};
    },
    getNextPageParam:(LastPage)=>(LastPage.HasMore?LastPage.Page+1:undefined)
  });

  const Claws=useMemo(()=>{
    const Seen=new Set();
    return (ClawQuery.data?.pages||[]).flatMap(({Claws:Items})=>Items).filter(({ClawId})=>!Seen.has(ClawId)&&Seen.add(ClawId));
  },[ClawQuery.data]);
  const Total=ClawQuery.data?.pages?.[0]?.Total??0;

  const UpdateParams=(Changes,Replace=false)=>{
    const Next=new URLSearchParams(SearchParams);
    Object.entries(Changes).forEach(([Key,Value])=>(Value===null||Value===""?Next.delete(Key):Next.set(Key,String(Value))));
    SetSearchParams(Next,{replace:Replace});
  };

  const HandleSearch=(Event)=>{
    const Value=Event.target.value;
    SetSearchText(Value);
    clearTimeout(SearchTimer.current);
    SearchTimer.current=setTimeout(()=>UpdateParams({search:Value.trim().slice(0,100)},true),300);
  };

  const HandlePrice=(Event)=>{
    Event.preventDefault();
    const Min=String(MinDraft).trim();
    const Max=String(MaxDraft).trim();
    if((Min&&!PricePattern.test(Min))||(Max&&!PricePattern.test(Max))){
      SetPriceError("Enter amounts of 0 or more with at most 2 decimals.");
      return;
    }
    if(Min&&Max&&Number(Min)>Number(Max)){
      SetPriceError("Minimum must not exceed maximum.");
      return;
    }
    SetPriceError("");
    UpdateParams({min:Min,max:Max});
  };

  const ClearFilters=()=>{
    clearTimeout(SearchTimer.current);
    SetPriceError("");
    const Next=new URLSearchParams(SearchParams);
    FilterKeys.forEach((Key)=>Next.delete(Key));
    SetSearchParams(Next);
  };

  const HasFilters=FilterKeys.some((Key)=>Key!=="sort"&&SearchParams.get(Key));
  const Busy=ClawQuery.isFetching;
  const FirstLoad=WaitingForTaxonomy||(ClawQuery.isLoading&&!ClawQuery.data);
  const TaxonomyDown=TaxonomyQuery.isError;

  return(
    <div className="ClawCatalog">
      <header className="CatalogHead">
        <small>Claws{Domain?` / ${Domain.Name}`:""}{Category?` / ${Category.Name}`:""}</small>
        <h1>{Category?.Name||Domain?.Name||"All Claws"}</h1>
        <p>Productized AI services from verified Pouncers, each sold as Basic, Standard and Premium packages. Funds held in escrow until you accept the delivery.</p>
      </header>

      <section className="Card FilterBar" aria-label="Filters" aria-busy={Busy}>
        <div className="Field FilterSearch">
          <label htmlFor="ClawSearch">Search</label>
          <input id="ClawSearch" className="Input" type="search" maxLength={100} placeholder="Title, Pouncer or category" value={SearchText} onChange={HandleSearch} />
        </div>
        <div className="Field">
          <label htmlFor="ClawDomain">Domain</label>
          <select id="ClawDomain" className="Select" value={Domain?.Code||""} disabled={TaxonomyQuery.isLoading||TaxonomyDown} onChange={(Event)=>UpdateParams({domain:Event.target.value,category:null})}>
            <option value="">{TaxonomyQuery.isLoading?"Loading domains...":"All domains"}</option>
            {Domains.map(({CategoryId:Id,Code,Name})=><option key={Id} value={Code}>{Name}</option>)}
          </select>
        </div>
        <div className="Field">
          <label htmlFor="ClawCategory">Category</label>
          <select id="ClawCategory" className="Select" value={Category?.Code||""} disabled={!Domain||Subcategories.length===0} onChange={(Event)=>UpdateParams({category:Event.target.value})}>
            <option value="">{Domain?`All ${Domain.Name}`:"Pick a domain first"}</option>
            {Subcategories.map(({CategoryId:Id,Code,Name})=><option key={Id} value={Code}>{Name}</option>)}
          </select>
        </div>
        <form className="PriceForm" onSubmit={HandlePrice} noValidate>
          <div className="Field">
            <label htmlFor="ClawMin">Min price (USD)</label>
            <input id="ClawMin" className="Input" type="number" inputMode="decimal" min={0} step="0.01" placeholder="0" value={MinDraft} onChange={(Event)=>SetMinDraft(Event.target.value)} aria-invalid={Boolean(PriceError)} aria-describedby={PriceError?"PriceError":undefined} />
          </div>
          <div className="Field">
            <label htmlFor="ClawMax">Max price (USD)</label>
            <input id="ClawMax" className="Input" type="number" inputMode="decimal" min={0} step="0.01" placeholder="Any" value={MaxDraft} onChange={(Event)=>SetMaxDraft(Event.target.value)} aria-invalid={Boolean(PriceError)} aria-describedby={PriceError?"PriceError":undefined} />
          </div>
          <button type="submit" className="BtnSecondary" disabled={Busy}>Apply</button>
          {PriceError&&<span id="PriceError" className="FieldError" role="alert">{PriceError}</span>}
        </form>
        <div className="Field">
          <label htmlFor="ClawSort">Sort by</label>
          <select id="ClawSort" className="Select" value={SortKey} onChange={(Event)=>UpdateParams({sort:Event.target.value==="rating"?null:Event.target.value})}>
            {Sorts.map(({Key,Name})=><option key={Key} value={Key}>{Name}</option>)}
          </select>
        </div>
      </section>

      {TaxonomyDown&&(
        <div className="CatalogAlert" role="alert" style={{marginTop:16}}>
          <span>Domains could not load, so the catalog shows every domain.</span>
          <button type="button" className="BtnSecondary" onClick={()=>TaxonomyQuery.refetch()} disabled={TaxonomyQuery.isFetching}>{TaxonomyQuery.isFetching?"Retrying...":"Retry"}</button>
        </div>
      )}

      <div className="ResultBar">
        <span aria-live="polite">{FirstLoad?"Loading Claws...":`${Total} ${Total===1?"Claw":"Claws"}${Busy?", updating...":""}`}</span>
        {HasFilters&&<button type="button" className="BtnText" onClick={ClearFilters}>Clear filters</button>}
      </div>

      {ClawQuery.isError&&(
        <div className="CatalogAlert" role="alert">
          <span>Claws could not load. {ClawQuery.error?.CleanMessage||"Try again in a moment."}</span>
          <button type="button" className="BtnSecondary" onClick={()=>ClawQuery.refetch()} disabled={Busy}>{Busy?"Retrying...":"Retry"}</button>
        </div>
      )}

      {FirstLoad?(
        <div className="ClawGrid" aria-busy="true" aria-label="Loading Claws">
          {Array.from({length:8},(_,Index)=>(
            <div key={Index} className="Card SkeletonCard">
              <span className="Skeleton" style={{height:96}} />
              <span className="Skeleton" style={{width:"45%"}} />
              <span className="Skeleton" style={{width:"90%",height:20}} />
              <span className="Skeleton" style={{width:"35%"}} />
            </div>
          ))}
        </div>
      ):Claws.length===0?(
        !ClawQuery.isError&&(
          <div className="EmptyState">
            <h3>{HasFilters?"No Claws match these filters":"No Claws yet"}</h3>
            <p>{HasFilters?"Try a wider price range or another domain.":"Pouncers have not published any Claws yet."}</p>
            {HasFilters&&<button type="button" className="BtnPrimary" onClick={ClearFilters}>Clear filters</button>}
          </div>
        )
      ):(
        <div className="ClawGrid">
          {Claws.map((Claw)=><ClawCard key={Claw.ClawId} data={Claw} />)}
        </div>
      )}

      {ClawQuery.hasNextPage&&!FirstLoad&&(
        <div className="LoadMore">
          <button type="button" className="BtnSecondary" onClick={()=>ClawQuery.fetchNextPage()} disabled={Busy}>
            {ClawQuery.isFetchingNextPage?"Loading...":`Load more Claws (${Claws.length} of ${Total})`}
          </button>
        </div>
      )}
    </div>
  );
};

export default Claws;

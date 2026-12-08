import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import { NormalizeUser } from "../../utils/authService";
import "./NewClaw.scss";

const Tiers=[
  {Key:"Basic",Hint:"Entry scope"},
  {Key:"Standard",Hint:"Most chosen"},
  {Key:"Premium",Hint:"Full scope"}
];
const Seed={
  DomainId:"",CategoryId:"",Title:"",Description:"",
  BasicPrice:"100",BasicCompute:"0",BasicDays:"5",
  StandardPrice:"250",StandardCompute:"25",StandardDays:"10",
  PremiumPrice:"500",PremiumCompute:"50",PremiumDays:"21"
};
const MoneyPattern=/^\d{1,10}(\.\d{1,2})?$/;
const ImageTypes=["image/png","image/jpeg","image/webp"];
const MaxCoverBytes=5*1024*1024;
const Total=(Form,Key)=>(Number(Form[`${Key}Price`])||0)+(Number(Form[`${Key}Compute`])||0);
const Money=(Val)=>`$${Number(Val||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;

const Validate=(Form,Subs,Cover)=>{
  const Errs={};
  if(!Form.DomainId)Errs.DomainId="Choose an AI domain.";
  if(Subs.length&&!Form.CategoryId)Errs.CategoryId="Choose a subcategory.";
  const Title=Form.Title.trim();
  if(Title.length<8||Title.length>120)Errs.Title="Title must be 8 to 120 characters.";
  const Desc=Form.Description.trim();
  if(Desc.length<30||Desc.length>2000)Errs.Description="Scope must be 30 to 2000 characters.";
  for(const {Key} of Tiers){
    const Price=Form[`${Key}Price`].trim();
    const Compute=Form[`${Key}Compute`].trim()||"0";
    const Days=Form[`${Key}Days`].trim();
    if(!MoneyPattern.test(Price)||Number(Price)<=0)Errs[`${Key}Price`]="Enter a price above $0 with at most 2 decimals.";
    if(!MoneyPattern.test(Compute))Errs[`${Key}Compute`]="Enter $0 or more with at most 2 decimals.";
    if(!/^\d{1,3}$/.test(Days)||Number(Days)<1||Number(Days)>365)Errs[`${Key}Days`]="Enter 1 to 365 days.";
  }
  if(!Errs.BasicPrice&&!Errs.StandardPrice&&Number(Form.StandardPrice)<Number(Form.BasicPrice))Errs.StandardPrice="Standard should not cost less than Basic.";
  if(!Errs.StandardPrice&&!Errs.PremiumPrice&&Number(Form.PremiumPrice)<Number(Form.StandardPrice))Errs.PremiumPrice="Premium should not cost less than Standard.";
  if(Cover&&!ImageTypes.includes(Cover.type))Errs.Cover="Use a PNG, JPEG or WebP image.";
  else if(Cover&&Cover.size>MaxCoverBytes)Errs.Cover="Cover must be 5 MB or smaller.";
  return Errs;
};

const NewClaw=()=>{
  const User=NormalizeUser(useRecoilValue(userState));
  const Navigate=useNavigate();
  const QueryClient=useQueryClient();
  const [Form,SetForm]=useState(Seed);
  const [Cover,SetCover]=useState(null);
  const [Errors,SetErrors]=useState({});
  const [ApiError,SetApiError]=useState("");
  const [Step,SetStep]=useState("");
  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);
  const Taxonomy=useQuery({
    queryKey:["taxonomy"],
    enabled:Boolean(User?.IsPouncer),
    staleTime:600000,
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/taxonomy");
      return data;
    }
  });
  const Domains=Array.isArray(Taxonomy.data?.Domains)?Taxonomy.data.Domains:[];
  const Subs=useMemo(()=>{
    const Domain=Domains.find((D)=>String(D.CategoryId)===String(Form.DomainId));
    return (Domain?.Children||[]).flatMap((C)=>[{CategoryId:C.CategoryId,Label:C.Name},...(C.Children||[]).map((G)=>({CategoryId:G.CategoryId,Label:`${C.Name} / ${G.Name}`}))]);
  },[Domains,Form.DomainId]);
  const CreateMutation=useMutation({
    mutationFn:async(Payload)=>{
      SetStep("Publishing Claw...");
      const {data}=await axiosFetch.post("/claws",Payload);
      const ClawId=data?.Claw?.ClawId;
      let CoverFailed="";
      if(Cover&&ClawId){
        try{
          SetStep("Uploading cover...");
          const Body=new FormData();
          Body.append("File",Cover);
          const Upload=await axiosFetch.post("/engagements/files/upload",Body,{headers:{"Content-Type":"multipart/form-data"}});
          const FileId=Upload.data?.FileAsset?.FileId;
          if(!FileId)throw new Error("The upload did not return a file id.");
          SetStep("Attaching cover...");
          await axiosFetch.post(`/claws/${ClawId}/cover`,{FileId});
        }catch(Err){
          CoverFailed=Err.CleanMessage||Err.message||"The cover could not be attached.";
        }
      }
      return {ClawId,CoverFailed};
    },
    onSuccess:({CoverFailed})=>{
      QueryClient.invalidateQueries({queryKey:["my-claws"]});
      QueryClient.invalidateQueries({queryKey:["claws"]});
      toast.success("Claw submitted for review.");
      if(CoverFailed)toast.error(`Claw saved, but the cover failed: ${CoverFailed} Add it from My Claws.`);
      Navigate("/my-claws");
    },
    onError:(Err)=>SetApiError(Err.CleanMessage||Err.message||"The Claw could not be published."),
    onSettled:()=>SetStep("")
  });
  const Change=(Event)=>{
    const {name,value}=Event.target;
    SetForm((Prev)=>({...Prev,[name]:value,...(name==="DomainId"?{CategoryId:""}:{})}));
    if(Errors[name])SetErrors((Prev)=>({...Prev,[name]:undefined}));
  };
  const Submit=(Event)=>{
    Event.preventDefault();
    SetApiError("");
    const Errs=Validate(Form,Subs,Cover);
    SetErrors(Errs);
    if(Object.keys(Errs).length){
      document.getElementById(Object.keys(Errs)[0])?.focus();
      return;
    }
    const Pack=(Key)=>({Price:Number(Form[`${Key}Price`]),ComputeAllowance:Number(Form[`${Key}Compute`]||0),DeliveryDays:Number(Form[`${Key}Days`])});
    CreateMutation.mutate({
      CategoryId:Number(Form.CategoryId||Form.DomainId),
      Title:Form.Title.trim(),
      Description:Form.Description.trim(),
      Basic:Pack("Basic"),
      Standard:Pack("Standard"),
      Premium:Pack("Premium")
    });
  };
  const FieldError=(Name)=>Errors[Name]?<span className="Error" id={`${Name}Error`}>{Errors[Name]}</span>:null;
  const Aria=(Name)=>({id:Name,name:Name,"aria-invalid":Boolean(Errors[Name]),"aria-describedby":Errors[Name]?`${Name}Error`:undefined});
  if(!User?.IsPouncer){
    return(
      <div className="ClawBuilder">
        <div className="EmptyState">
          <h3>Pouncer profile required</h3>
          <p>Only verified Pouncers can publish Claws.</p>
          <Link to="/claws" className="BtnSecondary">Browse Claws</Link>
        </div>
      </div>
    );
  }
  const Busy=CreateMutation.isLoading;
  return(
    <div className="ClawBuilder">
      <div className="Head">
        <h1>Create a Claw</h1>
        <p>Describe the AI service you deliver and price it in three packages. Funds held in escrow; compute passes through with no fee.</p>
      </div>
      {ApiError&&<div className="Alert" role="alert"><span>{ApiError}</span><button type="button" className="BtnText" onClick={()=>SetApiError("")}>Dismiss</button></div>}
      {Taxonomy.error&&<div className="Alert" role="alert">{Taxonomy.error.CleanMessage||"AI categories could not be loaded."}</div>}
      {Taxonomy.isLoading?(
        <div className="Layout">
          <div className="Card Stack">{[0,1,2,3].map((K)=><span key={K} className="Skeleton Line" />)}</div>
          <div className="Card Stack">{[0,1,2].map((K)=><span key={K} className="Skeleton Block" />)}</div>
        </div>
      ):!Taxonomy.error&&Domains.length===0?(
        <div className="EmptyState">
          <h3>No AI categories available</h3>
          <p>Claws need a category, and none are active right now. Try again later.</p>
        </div>
      ):!Taxonomy.error&&(
        <form className="Layout" onSubmit={Submit} noValidate>
          <section className="Card Stack">
            <h2>Scope</h2>
            <div className="Field">
              <label htmlFor="Title">Title</label>
              <input {...Aria("Title")} className="Input" maxLength={120} placeholder="Production RAG pipeline with evaluation harness" value={Form.Title} onChange={Change} />
              {FieldError("Title")}
            </div>
            <div className="Pair">
              <div className="Field">
                <label htmlFor="DomainId">AI domain</label>
                <select {...Aria("DomainId")} className="Select" value={Form.DomainId} onChange={Change}>
                  <option value="">Choose a domain</option>
                  {Domains.map((D)=><option key={D.CategoryId} value={D.CategoryId}>{D.Name}</option>)}
                </select>
                {FieldError("DomainId")}
              </div>
              <div className="Field">
                <label htmlFor="CategoryId">Subcategory</label>
                <select {...Aria("CategoryId")} className="Select" value={Form.CategoryId} onChange={Change} disabled={!Form.DomainId||Subs.length===0}>
                  <option value="">{!Form.DomainId?"Choose a domain first":Subs.length?"Choose a subcategory":"No subcategories"}</option>
                  {Subs.map((S)=><option key={S.CategoryId} value={S.CategoryId}>{S.Label}</option>)}
                </select>
                {FieldError("CategoryId")}
              </div>
            </div>
            <div className="Field">
              <label htmlFor="Description">Scope and deliverables</label>
              <textarea {...Aria("Description")} className="Input" rows={10} maxLength={2000} placeholder="Model architecture, datasets you support, deployment target, and what the client receives at handoff." value={Form.Description} onChange={Change} />
              <div className="FieldFoot">{FieldError("Description")||<span />}<small className="Num">{Form.Description.trim().length} / 2000</small></div>
            </div>
            <div className="Field">
              <label htmlFor="Cover">Cover image (optional)</label>
              <input id="Cover" type="file" className="Input File" accept={ImageTypes.join(",")} aria-invalid={Boolean(Errors.Cover)} onChange={(Event)=>{SetCover(Event.target.files?.[0]||null);SetErrors((Prev)=>({...Prev,Cover:undefined}));}} />
              {FieldError("Cover")||<small>PNG, JPEG or WebP, up to 5 MB. Shown publicly once the Claw is approved.</small>}
            </div>
          </section>
          <section className="Card Stack">
            <h2>Packages</h2>
            <table className="Table Matrix">
              <thead>
                <tr><th scope="col"></th>{Tiers.map(({Key,Hint})=><th key={Key} scope="col">{Key}<small>{Hint}</small></th>)}</tr>
              </thead>
              <tbody>
                {[["Price","Labor price ($)","0.01"],["Compute","Compute allowance ($)","0.01"],["Days","Delivery (days)","1"]].map(([Field,Label,StepVal])=>(
                  <tr key={Field}>
                    <th scope="row">{Label}</th>
                    {Tiers.map(({Key})=>(
                      <td key={Key}>
                        <input {...Aria(`${Key}${Field}`)} aria-label={`${Key} ${Label}`} type="number" inputMode="decimal" min={Field==="Days"?1:0} max={Field==="Days"?365:undefined} step={StepVal} className="Input Num" value={Form[`${Key}${Field}`]} onChange={Change} />
                        {FieldError(`${Key}${Field}`)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="TotalRow">
                  <th scope="row">Client pays</th>
                  {Tiers.map(({Key})=><td key={Key} className="Num">{Money(Total(Form,Key))}</td>)}
                </tr>
              </tbody>
            </table>
            <p className="Hint">A 5% trust fee applies to labor. Compute passes through with no fee. New Claws go to Trust &amp; Safety review before they appear in the marketplace.</p>
            <div className="Submit">
              <Link to="/my-claws" className="BtnSecondary">Cancel</Link>
              <button type="submit" className="BtnPrimary" disabled={Busy}>{Busy?Step||"Publishing Claw...":"Submit for review"}</button>
            </div>
          </section>
        </form>
      )}
    </div>
  );
};

export default NewClaw;

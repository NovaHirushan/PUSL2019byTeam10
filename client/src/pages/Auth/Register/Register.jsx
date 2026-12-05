import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSetRecoilState } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../../atoms";
import { ActivatePouncerProfile, RegisterUser } from "../../../utils/authService";
import "./Register.scss";

const Register=()=>{
  const Navigate=useNavigate();
  const SetUser=useSetRecoilState(userState);
  const [Loading,SetLoading]=useState(false);
  const [FormInput,SetFormInput]=useState({
    DisplayName:"",
    Email:"",
    Password:"",
    CountryCode:"US",
    IsClient:true,
    IsPouncer:false,
    AnalyticsConsent:false,
    Headline:"",
    HourlyRateUsd:"45",
    Bio:"",
    GitHubUrl:"",
    HuggingFaceUrl:""
  });

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const HandleChange=(Event)=>{
    const {name,value,type,checked}=Event.target;
    SetFormInput((Prev)=>({...Prev,[name]:type==="checkbox"?checked:value}));
  };

  const HandleSubmit=async(Event)=>{
    Event.preventDefault();
    if(FormInput.DisplayName.trim().length<2){
      toast.error("Display name must be at least 2 characters.");
      return;
    }
    if(!FormInput.Email.trim()){
      toast.error("Email is required.");
      return;
    }
    if(FormInput.Password.length<8){
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if(FormInput.CountryCode.trim().length!==2){
      toast.error("Use a 2-letter country code (e.g., US, LK).");
      return;
    }
    if(FormInput.IsPouncer){
      if(FormInput.Headline.trim().length<5||FormInput.Bio.trim().length<10){
        toast.error("Pouncers need a headline (5+ chars) and bio (10+ chars).");
        return;
      }
      const Rate=Number(FormInput.HourlyRateUsd);
      if(Number.isNaN(Rate)||Rate<5||Rate>2000){
        toast.error("Hourly rate must be between $5 and $2,000.");
        return;
      }
    }

    SetLoading(true);
    try{
      const RegData=await RegisterUser(FormInput);
      let FinalUser=RegData.User;
      if(FormInput.IsPouncer){
        FinalUser=await ActivatePouncerProfile(FormInput);
      }
      SetUser(FinalUser);
      toast.success("Account created! Welcome to Pouncers.");
      Navigate("/",{replace:true});
    }catch(Err){
      toast.error(Err.CleanMessage||"Registration failed.");
    }finally{
      SetLoading(false);
    }
  };

  return(
    <div className="register-page">
      <form className="register-shell" onSubmit={HandleSubmit}>
        <div className="register-col">
          <h1>Create a Pouncers account</h1>
          <p className="sub-copy">Hire AI engineers or activate your Pouncer profile in one step.</p>

          <div className="field-group">
            <label htmlFor="DisplayName">Display Name</label>
            <input id="DisplayName" name="DisplayName" type="text" className="input-control" placeholder="Nova Hirushan" value={FormInput.DisplayName} onChange={HandleChange} />
          </div>

          <div className="field-group">
            <label htmlFor="Email">Email Address</label>
            <input id="Email" name="Email" type="email" className="input-control" placeholder="you@domain.com" value={FormInput.Email} onChange={HandleChange} />
          </div>

          <div className="field-group">
            <label htmlFor="Password">Password (min 8 characters)</label>
            <input id="Password" name="Password" type="password" className="input-control" placeholder="••••••••" value={FormInput.Password} onChange={HandleChange} />
          </div>

          <div className="field-group">
            <label htmlFor="CountryCode">Country Code (2-letter ISO)</label>
            <input id="CountryCode" name="CountryCode" type="text" maxLength={2} className="input-control" placeholder="US" value={FormInput.CountryCode} onChange={HandleChange} />
          </div>

          <label className="checkbox-row">
            <input name="AnalyticsConsent" type="checkbox" checked={FormInput.AnalyticsConsent} onChange={HandleChange} />
            Allow anonymized product telemetry
          </label>

          <button type="submit" className="btn-primary" style={{width:"100%",padding:"12px",marginTop:"auto"}} disabled={Loading}>
            {Loading?"Creating account...":"Create Account"}
          </button>
        </div>

        <div className="register-col pouncer-panel">
          <div className="signin-prompt">
            Already have an account? <Link to="/login">Sign in</Link>
          </div>

          <h1>Offer AI Services</h1>
          <p className="sub-copy">Enable Pouncer mode to list 3-tier Claws and bid on Hunts.</p>

          <div className="toggle-card">
            <span>Activate Pouncer profile</span>
            <label className="switch" htmlFor="IsPouncer">
              <input id="IsPouncer" type="checkbox" name="IsPouncer" checked={FormInput.IsPouncer} onChange={HandleChange} />
              <span className="slider"></span>
            </label>
          </div>

          {FormInput.IsPouncer?(
            <>
              <div className="field-group">
                <label htmlFor="Headline">Engineering Headline</label>
                <input id="Headline" name="Headline" type="text" className="input-control" placeholder="RAG & Multi-Agent Systems Engineer" value={FormInput.Headline} onChange={HandleChange} />
              </div>

              <div className="field-group">
                <label htmlFor="HourlyRateUsd">Hourly Rate (USD)</label>
                <input id="HourlyRateUsd" name="HourlyRateUsd" type="number" min={5} max={2000} className="input-control" value={FormInput.HourlyRateUsd} onChange={HandleChange} />
              </div>

              <div className="field-group">
                <label htmlFor="Bio">Technical Bio</label>
                <textarea id="Bio" name="Bio" rows="3" className="input-control" placeholder="Describe your AI stack, models, and production deployments..." value={FormInput.Bio} onChange={HandleChange}></textarea>
              </div>

              <div className="field-group">
                <label htmlFor="GitHubUrl">GitHub URL (optional)</label>
                <input id="GitHubUrl" name="GitHubUrl" type="url" className="input-control" placeholder="https://github.com/username" value={FormInput.GitHubUrl} onChange={HandleChange} />
              </div>

              <div className="field-group">
                <label htmlFor="HuggingFaceUrl">Hugging Face URL (optional)</label>
                <input id="HuggingFaceUrl" name="HuggingFaceUrl" type="url" className="input-control" placeholder="https://huggingface.co/username" value={FormInput.HuggingFaceUrl} onChange={HandleChange} />
              </div>
            </>
          ):(
            <div className="pouncer-placeholder">
              Registering as a Client by default lets you commission Claws, post custom AI Hunts, and lock milestone escrow. Toggle Pouncer mode on at any time—now or later from your profile menu—to sell AI engineering services.
            </div>
          )}
        </div>
      </form>
    </div>
  );
};

export default Register;
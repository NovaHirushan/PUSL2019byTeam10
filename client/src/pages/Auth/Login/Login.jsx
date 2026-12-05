import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useSetRecoilState } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../../atoms";
import { LoginUser } from "../../../utils/authService";
import "./Login.scss";

const Login=()=>{
  const [FormInput,SetFormInput]=useState({Email:"",Password:""});
  const [ErrorMsg,SetErrorMsg]=useState(null);
  const [Loading,SetLoading]=useState(false);
  const [LogoVisible,SetLogoVisible]=useState(true);
  const SetUser=useSetRecoilState(userState);
  const Navigate=useNavigate();
  const Location=useLocation();

  useEffect(()=>{
    window.scrollTo(0,0);
  },[]);

  const HandleChange=(Event)=>{
    const {name,value}=Event.target;
    SetFormInput((Prev)=>({...Prev,[name]:value}));
  };

  const HandleSubmit=async(Event)=>{
    Event.preventDefault();
    if(!FormInput.Email.trim()||!FormInput.Password){
      toast.error("Please enter both email and password.");
      return;
    }
    SetLoading(true);
    SetErrorMsg(null);
    try{
      const Data=await LoginUser(FormInput.Email.trim(),FormInput.Password);
      SetUser(Data.User);
      toast.success(`Welcome back, ${Data.User.DisplayName}!`);
      Navigate(Location.state?.from||"/",{replace:true});
    }catch(Err){
      const Msg=Err.CleanMessage||"Login failed.";
      SetErrorMsg(Msg);
      toast.error(Msg);
    }finally{
      SetLoading(false);
    }
  };

  return(
    <div className="auth-page">
      <form className="auth-card" onSubmit={HandleSubmit}>
        <Link to="/" className="auth-brand">
          {LogoVisible&&(
            <img src="/media/logo.png" alt="Pouncers" onError={()=>SetLogoVisible(false)} />
          )}
          <span>pouncers<b>.</b></span>
        </Link>

        <div className="auth-header">
          <h1>Welcome back</h1>
          <p>Sign in to manage your AI Claws, Hunts, and escrow engagements.</p>
        </div>

        <div className="field-group">
          <label htmlFor="Email">Email Address</label>
          <input
            id="Email"
            name="Email"
            type="email"
            className="input-control"
            placeholder="you@domain.com"
            value={FormInput.Email}
            onChange={HandleChange}
          />
        </div>

        <div className="field-group">
          <label htmlFor="Password">Password</label>
          <input
            id="Password"
            name="Password"
            type="password"
            className="input-control"
            placeholder="Enter your password"
            value={FormInput.Password}
            onChange={HandleChange}
          />
        </div>

        {ErrorMsg&&<div className="auth-error">{ErrorMsg}</div>}

        <button className="btn-primary" style={{width:"100%",padding:"12px"}} disabled={Loading} type="submit">
          {Loading?"Signing in...":"Sign In"}
        </button>

        <p className="auth-footer-link">
          New to Pouncers? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </div>
  );
};

export default Login;
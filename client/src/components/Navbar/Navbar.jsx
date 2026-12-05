import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useRecoilState } from "recoil";
import toast from "react-hot-toast";
import { userState } from "../../atoms";
import { ActivatePouncerProfile, LogoutUser } from "../../utils/authService";
import "./Navbar.scss";

const DomainLinks=[
  {Path:"/gigs?domain=GENAI",Name:"Generative AI & Agents"},
  {Path:"/gigs?domain=ML",Name:"Machine Learning"},
  {Path:"/gigs?domain=DL",Name:"Deep Learning"},
  {Path:"/gigs?domain=NLP",Name:"Natural Language"},
  {Path:"/gigs?domain=CV",Name:"Computer Vision"},
  {Path:"/gigs?domain=DA",Name:"Data Analytics"},
];

const Navbar=()=>{
  const [ShowMenu,SetShowMenu]=useState(false);
  const [ShowPanel,SetShowPanel]=useState(false);
  const [ShowPouncerModal,SetShowPouncerModal]=useState(false);
  const [Activating,SetActivating]=useState(false);
  const [LogoVisible,SetLogoVisible]=useState(true);
  const [PouncerForm,SetPouncerForm]=useState({
    Headline:"",
    HourlyRateUsd:"50",
    Bio:"",
    GitHubUrl:"",
    HuggingFaceUrl:""
  });

  const {pathname}=useLocation();
  const Navigate=useNavigate();
  const [User,SetUser]=useRecoilState(userState);

  useEffect(()=>{
    const HandleScroll=()=>SetShowMenu(window.scrollY>10);
    window.addEventListener("scroll",HandleScroll);
    return ()=>window.removeEventListener("scroll",HandleScroll);
  },[]);

  const HandleLogout=async(Event)=>{
    Event.preventDefault();
    try{
      await LogoutUser();
    }catch{
      SetUser(null);
    }finally{
      SetUser(null);
      SetShowPanel(false);
      toast.success("Signed out.");
      Navigate("/");
    }
  };

  const HandleBecomePouncerClick=()=>{
    if(!User){
      Navigate("/register");
      return;
    }
    SetShowPanel(false);
    SetShowPouncerModal(true);
  };

  const HandleActivateSubmit=async(Event)=>{
    Event.preventDefault();
    if(PouncerForm.Headline.trim().length<5||PouncerForm.Bio.trim().length<10){
      toast.error("Headline (5+ chars) and bio (10+ chars) are required.");
      return;
    }
    SetActivating(true);
    try{
      const UpdatedUser=await ActivatePouncerProfile(PouncerForm);
      SetUser(UpdatedUser);
      SetShowPouncerModal(false);
      toast.success("Pouncer profile activated! You can now publish Claws.");
    }catch(Err){
      toast.error(Err.CleanMessage||"Failed to activate Pouncer profile.");
    }finally{
      SetActivating(false);
    }
  };

  const IsLightBar=ShowMenu||pathname!=="/";

  return(
    <>
      <nav className={IsLightBar?"navbar active":"navbar"}>
        <div className="container">
          <div className="logo">
            <Link to="/" className="brand-link">
              {LogoVisible&&(
                <img
                  src="/media/logo.png"
                  alt="Pouncers"
                  onError={()=>SetLogoVisible(false)}
                />
              )}
              <span className="wordmark">
                pouncers<span>.</span>
              </span>
            </Link>
          </div>

          <div className="links">
            <div className="menu-links">
              <Link to="/gigs" className="link nav-item">Explore Claws</Link>
              <Link to="/hunts" className="link nav-item">AI Hunts</Link>
              {!User?.IsPouncer&&(
                <span className="nav-item" onClick={HandleBecomePouncerClick}>
                  Become a Pouncer
                </span>
              )}
            </div>

            {!User&&(
              <>
                <Link to="/login" className="link nav-item">Sign in</Link>
                <button type="button" className="join-btn" onClick={()=>Navigate("/register")}>
                  Join
                </button>
              </>
            )}

            {User&&(
              <div className="user" onClick={()=>SetShowPanel(!ShowPanel)}>
                <img src="/media/noavatar.png" alt={User.DisplayName} />
                <span>{User.DisplayName}</span>
                {ShowPanel&&(
                  <div className="options" onClick={(E)=>E.stopPropagation()}>
                    <Link className="wallet-pill" to="/wallet" onClick={()=>SetShowPanel(false)}>
                      <span>Wallet</span>
                      <span>${Number(User.AvailableBalanceUsd||0).toFixed(2)}</span>
                    </Link>

                    {User.IsPouncer?(
                      <>
                        <Link className="dropdown-item" to="/my-gigs" onClick={()=>SetShowPanel(false)}>
                          My Claws
                        </Link>
                        <Link className="dropdown-item" to="/organize" onClick={()=>SetShowPanel(false)}>
                          Publish New Claw
                        </Link>
                      </>
                    ):(
                      <span className="dropdown-item" onClick={HandleBecomePouncerClick}>
                        Activate Pouncer Mode
                      </span>
                    )}

                    <Link className="dropdown-item" to="/orders" onClick={()=>SetShowPanel(false)}>
                      Engagements
                    </Link>
                    <Link className="dropdown-item" to="/messages" onClick={()=>SetShowPanel(false)}>
                      Messages
                    </Link>
                    <Link className="dropdown-item" to="/wallet" onClick={()=>SetShowPanel(false)}>
                      Ledger &amp; Payouts
                    </Link>
                    {User.StaffRole&&(
                      <Link className="dropdown-item" to="/admin" onClick={()=>SetShowPanel(false)}>
                        Staff Admin ({User.StaffRole})
                      </Link>
                    )}
                    <a href="/" className="dropdown-item danger" onClick={HandleLogout}>
                      Logout
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {IsLightBar&&(
          <div className="domain-strip">
            <div className="domain-strip-inner">
              {DomainLinks.map(({Path,Name})=>(
                <Link key={Name} className="domain-link" to={Path}>
                  {Name}
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>

      {ShowPouncerModal&&(
        <div className="pouncer-modal-backdrop" onClick={()=>SetShowPouncerModal(false)}>
          <form
            className="pouncer-modal-card"
            onSubmit={HandleActivateSubmit}
            onClick={(E)=>E.stopPropagation()}
          >
            <h2>Activate Pouncer Profile</h2>
            <p>Set up your AI engineering credentials to publish Claws and bid on Hunts.</p>

            <input
              className="input-control"
              type="text"
              placeholder="Headline (e.g., Custom LLM & RAG Architect)"
              value={PouncerForm.Headline}
              onChange={(E)=>SetPouncerForm({...PouncerForm,Headline:E.target.value})}
            />
            <input
              className="input-control"
              type="number"
              min={5}
              max={2000}
              placeholder="Hourly Rate (USD)"
              value={PouncerForm.HourlyRateUsd}
              onChange={(E)=>SetPouncerForm({...PouncerForm,HourlyRateUsd:E.target.value})}
            />
            <textarea
              className="input-control"
              rows={4}
              placeholder="Technical bio (frameworks, models, deployment experience)..."
              value={PouncerForm.Bio}
              onChange={(E)=>SetPouncerForm({...PouncerForm,Bio:E.target.value})}
            />
            <input
              className="input-control"
              type="url"
              placeholder="GitHub URL (optional)"
              value={PouncerForm.GitHubUrl}
              onChange={(E)=>SetPouncerForm({...PouncerForm,GitHubUrl:E.target.value})}
            />
            <input
              className="input-control"
              type="url"
              placeholder="Hugging Face URL (optional)"
              value={PouncerForm.HuggingFaceUrl}
              onChange={(E)=>SetPouncerForm({...PouncerForm,HuggingFaceUrl:E.target.value})}
            />

            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={()=>SetShowPouncerModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={Activating}>
                {Activating?"Activating...":"Activate"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};

export default Navbar;
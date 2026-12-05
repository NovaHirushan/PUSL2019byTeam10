import { useState } from "react";
import { Link } from "react-router-dom";
import "./Footer.scss";

const Footer=()=>{
  const [LogoVisible,SetLogoVisible]=useState(true);

  return(
    <footer className="pouncers-footer">
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="brand-col">
            <Link to="/" className="footer-brand">
              {LogoVisible&&(
                <img
                  src="/media/logo.png"
                  alt="Pouncers"
                  onError={()=>SetLogoVisible(false)}
                />
              )}
              <span>
                pouncers<b>.</b>
              </span>
            </Link>
            <p>
              Enterprise AI engineering marketplace with milestone escrow, compute line-item budgeting, and real-time DLP governance.
            </p>
          </div>

          <div className="link-col">
            <h4>AI Domains</h4>
            <Link to="/gigs?domain=GENAI">Generative AI &amp; Agents</Link>
            <Link to="/gigs?domain=ML">Machine Learning</Link>
            <Link to="/gigs?domain=DL">Deep Learning</Link>
            <Link to="/gigs?domain=NLP">Natural Language</Link>
            <Link to="/gigs?domain=CV">Computer Vision</Link>
            <Link to="/gigs?domain=DA">Data Analytics</Link>
          </div>

          <div className="link-col">
            <h4>Marketplace</h4>
            <Link to="/gigs">Explore Claws</Link>
            <Link to="/hunts">AI Project Hunts</Link>
            <Link to="/organize">Publish a Claw</Link>
            <Link to="/orders">Active Engagements</Link>
          </div>

          <div className="link-col">
            <h4>Governance &amp; Ledger</h4>
            <Link to="/wallet">Double-Entry Wallet</Link>
            <Link to="/messages">DLP Thread Center</Link>
            <Link to="/admin">Staff Command Center</Link>
            <Link to="/register">Join Pouncers</Link>
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; {new Date().getFullYear()} Pouncers.com. All rights reserved.</span>
          <div className="protocol-badges">
            <span>SQL ESCROW</span>
            <span>&bull;</span>
            <span>SHA-256 ARTIFACTS</span>
            <span>&bull;</span>
            <span>DLP GUARD</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
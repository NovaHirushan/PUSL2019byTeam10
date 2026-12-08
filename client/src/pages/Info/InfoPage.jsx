import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import NotFound from "../NotFound/NotFound";
import "./InfoPage.scss";

const Pages={
  "how-escrow-works":{Title:"How escrow works",Body:["When you order a Claw or award a Hunt, the full price is paid into escrow before work starts: labor, compute and the 5% trust fee.","Each milestone is released to the Pouncer only when you approve it, or automatically 72 hours after delivery if you do not respond.","Funds held in escrow are frozen while a dispute is open and are never released until it is resolved."]},
  "pricing-and-fees":{Title:"Pricing and fees",Body:["Every price is fixed and in USD. Clients pay a 5% trust fee on labor; compute passes through with no fee.","Pouncers pay a commission on labor only: 10% as a Scout or Stalker, 8% as an Apex Pouncer.","Example: $2,000 labor plus $400 compute costs the client $2,500, and a Scout receives $2,200."]},
  "merit-ranks":{Title:"Merit Ranks",Body:["Every verified Pouncer starts as a Scout, with up to 5 active Claws and 7-day clearing.","Stalker needs 3 completed Engagements, a 4.50 rating and $1,500 earned, and unlocks 12 Claws with 5-day clearing.","Apex Pouncer needs 10 completed, a 4.70 rating, $10,000 earned and 95% on time, and brings unlimited Claws, an 8% commission and 3-day clearing."]},
  "hunt-trophies":{Title:"Hunt Trophies",Body:["A Hunt Trophy is the shareable card created when a Hunt Engagement is completed.","It lets Pouncers show finished, paid work rather than claims. Trophies are never issued for work still in escrow."]},
  "payouts":{Title:"Payouts",Body:["Released milestone earnings stay pending for your rank's clearing period, 7, 5 or 3 days, with no open dispute, then become available.","Request a payout from your Wallet; an Admin approves it before it is paid. Your compute share is passed to you in full."]},
  "trust-and-safety":{Title:"Trust and Safety",Body:["Every payment runs through escrow and a balanced, append-only ledger, so money is never lost between parties.","Uploaded files are scanned, and only clean files can be downloaded or delivered. Messages are checked for attempts to move work off the platform."]},
  "off-platform-policy":{Title:"Off-platform policy",Body:["Sharing phone numbers, emails, meeting links or other apps such as WhatsApp, Telegram or Discord, or asking to pay directly, is not allowed.","High-confidence matches are quarantined and the sender's account is restricted until an Admin reviews it.","Confirmed strikes within 180 days: first a warning and 24-hour freeze, second a 7-day suspension and a rank drop, third a permanent ban."]},
  "dispute-resolution":{Title:"Dispute resolution",Body:["Either party can open a dispute on an active Engagement; the escrowed payment is frozen while it is reviewed.","An Admin resolves it as a full refund, a release to the Pouncer, or a split. On a split, both parts settle in one transaction and the trust fee is kept."]},
  "data-and-nda":{Title:"Data and NDA handling",Body:["Clients mark each Hunt as public, internal, confidential (NDA) or regulated.","Confidential and regulated Hunts cannot start until both parties sign the NDA. Production datasets are visible only once the Engagement is active."]},
  "about":{Title:"About Pouncers",Body:["Pouncers is the marketplace for applied AI work. Clients buy ready-made Claws in Basic, Standard and Premium packages, or post custom Hunts for Pouncers to bid on.","It is built by Team 10 of NSBM and Plymouth University, class of 2028."]},
  "help":{Title:"Help Center",Body:["Browse Claws to buy a packaged AI service, or post a Hunt to describe custom work and collect Proposals.","Track every Engagement, milestone and delivery from Orders, and talk to the other party in Messages. For money questions, see How escrow works and Pricing and fees."]},
  "contact":{Title:"Contact",Body:["Signed-in members can reach the other party on any Proposal or Engagement in Messages.","For a problem with a payment or a delivery, open a dispute from the Engagement page so an Admin reviews it."]},
  "terms":{Title:"Terms",Body:["All work is fixed price in USD and paid through milestones held in escrow; there are no hourly contracts.","Reviews can only be left once an Engagement is completed, one per side. Self-dealing, such as bidding on your own Hunt or ordering your own Claw, is not allowed."]},
  "privacy":{Title:"Privacy",Body:["We keep the account, Engagement and payment records needed to run escrow and the ledger.","Usage data is collected only if you opt in when you register. Messages are scanned automatically to enforce the off-platform policy."]},
  "cookies":{Title:"Cookies",Body:["Pouncers keeps a sign-in token in your browser so you stay signed in.","Optional usage analytics run only if you opted in. No advertising cookies are used."]},
};

const InfoPage=()=>{
  const {slug}=useParams();
  const Page=Pages[slug];
  useEffect(()=>{window.scrollTo(0,0);},[slug]);
  if(!Page)return <NotFound />;
  return(
    <div className="PageShell InfoPage">
      <article>
        <h1>{Page.Title}</h1>
        {Page.Body.map((Line)=><p key={Line}>{Line}</p>)}
        <div className="InfoActions">
          <Link to="/claws" className="BtnPrimary">Browse Claws</Link>
          <Link to="/info/help" className="BtnSecondary">Help Center</Link>
        </div>
      </article>
    </div>
  );
};

export default InfoPage;

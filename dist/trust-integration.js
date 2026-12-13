'use strict';
// Trust views and architecture references do not turn this browser into an enforcement service.
for(const nav of [BASE_NAV,V2_NAV,NAV]){
  if(!nav.some(item=>item[0]==='trust')){
    const after=nav.findIndex(item=>item[0]==='governance');
    nav.splice(after<0?1:after+1,0,['trust','Trust Layer','lock']);
  }
}
for(const nav of [BASE_NAV,V2_NAV,NAV]){
  if(!nav.some(item=>item[0]==='alfred')){
    const after=nav.findIndex(item=>item[0]==='architecture');
    nav.splice(after<0?1:after+1,0,['alfred','Alfred blueprint','agents']);
  }
}
for(const nav of [BASE_NAV,V2_NAV,NAV]){
  if(!nav.some(item=>item[0]==='alfred-v3')){
    const after=nav.findIndex(item=>item[0]==='overview');
    nav.splice(after+1,0,['alfred-v3','Alfred V3','bolt']);
  }
}
const architectureBeforeTrust=architectureGraph;
architectureGraph=function(){
  const graph=architectureBeforeTrust(),y=graph.height;
  const distributed=isV2();
  const runs=typeof trustRuns==='function'?trustRuns():[];
  const count=Array.isArray(runs)?runs.length:0;
  const add=(id,label,metric,status,x,dependencies,detail,facts)=>{
    graph.nodes.push({id,label,metric,status,x,y:y+54,w:630,h:112,dependencies,detail,facts,page:'trust'});
    dependencies.forEach(source=>{if(graph.nodes.some(n=>n.id===source))graph.edges.push({source,target:id})});
  };
  add('trust-policy','Trust policy authority','Versioned contracts · assurance','Production design',90,['governance','models'],
    'The proposed central authority publishes reviewed policy bundles, model endpoint contracts, workload identities and evaluation requirements. Each execution boundary verifies the applicable contract; provider handling and retention claims require evidence for the exact route.',
    [['Authority','Central control plane'],['Contract state','Design only · no signature verification service'],['Evidence','Qualification, retention, residency and change control'],['Trust rehearsals in this tab',String(count)],['Model output','A proposal, never an authorization']]);
  const context=graph.nodes.filter(n=>n.id==='memory'||n.id.startsWith('memory:')).map(n=>n.id);
  add('trust-gateway',distributed?'Local trust gateway':'Regional trust gateway',distributed?'On-prem · bounded offline authority':'Managed regional execution cell','Design + rehearsal',820,['trust-policy','treasury',...context],
    distributed?'The proposed local gateway verifies policy leases and enforces tenant context, inference egress, output checks and tool admission beside the ERP. Raw memory and prompt payloads stay inside their approved boundary; bounded receipts synchronize centrally. The browser demonstrates decisions only.':'The proposed regional gateway enforces identity, scoped context, inference egress, response validation and tool admission inside each execution cell. ERP writes require a credential-owning broker and explicit acknowledgments; the browser connects to neither.',
    [['Placement',distributed?'Independent site runtime':'Regional cloud execution cell'],['Rehearsal boundary','Fixed synthetic fixtures · no execution'],['Inference route','Qualified endpoint contract required'],['ERP actions','Scoped broker, approvals, conditional writes'],['Feedback','Reviewed memory proposals · no automatic activation']]);
  graph.groups.push({label:distributed?'TRUST LAYER · CENTRAL AUTHORITY / LOCAL ENFORCEMENT DESIGN':'TRUST LAYER · CENTRAL AUTHORITY / REGIONAL ENFORCEMENT DESIGN',x:12,y,w:1516,h:200});
  graph.height=y+230;
  const reported=typeof deployedAgentRecords==='function'?deployedAgentRecords():[];
  if(reported.some(agent=>agent.id==='alfred-dach')){
    const core=graph.nodes.find(node=>node.id==='core');
    if(core){core.facts=core.facts.map(pair=>pair[0]==='Agents'?['Simulated agents',pair[1]]:pair);core.facts.push(['Reported ERP platforms',String(reported.length)])}
    const row=graph.height;
    graph.nodes.push({id:'reported:alfred-dach',label:'Alfred · DACH ERP',metric:'Development · co-creation',status:'No active customers',x:455,y:row+54,w:630,h:112,dependencies:['trust-policy','trust-gateway'],page:'alfred',detail:'A full front-to-back ERP in development and expert/co-creation testing, according to the CPO. The CTO supplied an AWS C1/C2 architecture and a pinned repository report. OpenAI-backed code defaults are separate from the planned Kong gateway with Bedrock and Fireworks. ZOS has no live connection or verified runtime configuration.',facts:[['Source','CPO / CTO reports and supplied C1/C2'],['Product scope','Recruiting and CRM through gross payroll'],['Active customers','0 · CPO report'],['Repository default','OpenAI · gpt-6-luna · not live-verified'],['Gateway target','Kong → Bedrock / Fireworks · planned'],['Control authority','Not enrolled · no production commands'],['Next step','Confirm owner, live settings, gateway contract and workflow baselines']]});
    graph.edges.push({source:'trust-policy',target:'reported:alfred-dach'},{source:'trust-gateway',target:'reported:alfred-dach'});
    graph.groups.push({label:'ALFRED · REPORTED PRODUCT / ZOS INTEGRATION DESIGN',x:12,y:row,w:1516,h:200});
    graph.height=row+230;
    const conceptRow=graph.height;
    graph.nodes.push({id:'design:alfred-v3',label:'Alfred V3 · outcome runtime',metric:'Operational commitments · supervised responses',status:'Product proposal',x:455,y:conceptRow+54,w:630,h:112,dependencies:['reported:alfred-dach','trust-policy','trust-gateway'],page:'alfred-v3',detail:'An Alfred-specific product layer connects a staffing event to a bounded case, derived commitment graph, consequence rehearsal, scoped supervisor decision, deterministic ERP command and accepted outcome. It reuses ZOS governance on a qualified V1 or V2 foundation. Interactive cases are synthetic and have no business authority.',facts:[['Product unit','An accepted business outcome'],['Context','Rebuildable operational twin + reviewed Agent Memory'],['Action authority','SoR permissions, source versions and scoped approval'],['Learning','Evidence → reviewed proposal → evaluated version'],['Experience','Synthetic outcome workbench · no ERP connection']]});
    for(const source of ['reported:alfred-dach','trust-policy','trust-gateway'])graph.edges.push({source,target:'design:alfred-v3'});
    graph.groups.push({label:'ALFRED V3 · PROPOSED PRODUCT LAYER / SHARED ZOS FOUNDATION',x:12,y:conceptRow,w:1516,h:200});
    graph.height=conceptRow+230;
  }
  return graph;
};
const architecturePageBeforeTrust=pages.architecture;
pages.architecture=function(){return architecturePageBeforeTrust().replace('Node values come from the existing fleet','Trust nodes describe the proposed enforcement boundary and local rehearsal history. Node values come from the existing fleet')};
navigate();

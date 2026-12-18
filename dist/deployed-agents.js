'use strict';
/* Reported product evidence is separate from the six simulated agent contracts. */
const DEPLOYED_AGENT_REPORTS=Object.freeze([Object.freeze({
 id:'alfred-dach',name:'Alfred',recordType:'erp-platform',market:'DACH',operations:'europe',
 deploymentStatus:'product-development',connectionStatus:'not-connected',
 source:'CPO and CTO reports supplied by workspace owner',productStatusSource:'CPO report',
 purpose:'Integrated recruiting and CRM, contracts, onboarding, scheduling, time tracking, gross payroll and worker conversations',
 erp:'Alfred / Elevate integrated ERP',activeCustomers:0,
 goToMarketTarget:'Q1 · planned; date not independently confirmed',
 repositoryProvider:'OpenAI',repositoryModelDefault:'gpt-6-luna',
 repositoryCommit:'80d8c1f0244260f031103160c028795c1ea60b88',
 repositorySource:'CTO-shared Alfred repository report; code and live settings not independently verified',
 reportedRuntime:'AWS · ECS Fargate · private ERP Core · Aurora PostgreSQL',
 architectureSource:'CTO-supplied C1/C2 diagram',
 gatewayStatus:'planned',gatewayProviders:'Amazon Bedrock and Fireworks',
 owner:null,provider:null,runtimeLocation:null,autonomy:null,outcomes:null,spend:null
})]);
function deployedAgentRecords(){return typeof operationsScopeId==='function'&&operationsScopeId()==='europe'?DEPLOYED_AGENT_REPORTS.map(record=>({...record})):[]}
function deployedAgentDocUrl(name){return new URL(location.pathname.endsWith('/dist/index.html')?'../'+name:name,location.href).href}
function deployedAgentCard(record){return `<section class="reported-agent-card" aria-label="Alfred ERP platform · reported product status"><div class="reported-agent-mark" aria-hidden="true">A</div><div class="reported-agent-copy"><div><strong>${esc(record.name)} · ERP platform</strong><span class="reported-agent-status">Development &amp; co-creation</span></div><p>${esc(record.market)} market <span aria-hidden="true">·</span> 0 active customers · CPO reported <span aria-hidden="true">·</span> Telemetry not connected</p></div><a class="button small" href="#alfred-v3" data-alfred-blueprint>Explore Alfred V3 ${icon('arrow')}</a></section>`}
function deployedAgentRow(record,compact){return `<tr class="reported-agent-row" tabindex="0" role="button" aria-label="Inspect ${esc(record.name)}, ${esc(record.market)} ERP platform in development" data-deployed-agent="${esc(record.id)}"><td><div class="agent-name"><span class="reported-agent-mark" aria-hidden="true">A</span><span><strong>${esc(record.name)} · ERP platform</strong><small>${esc(record.market)} · 0 active customers (CPO)</small></span></div></td><td><span class="reported-agent-status">Development &amp; co-creation</span><small class="reported-telemetry">Telemetry not connected</small></td><td><span title="Autonomy not provided">—</span></td><td class="optional"><span title="Outcomes not connected">—</span></td><td><span title="Spend not connected">—</span></td>${compact?'':`<td>${esc(record.market)}<small class="reported-telemetry">Market, not hosting location</small></td>`}<td aria-hidden="true">↗</td></tr>`}
function deployedAgentMatches(record,compact){if(compact)return true;const region=typeof filterRegion==='string'?filterRegion:'all',query=typeof filterText==='string'?filterText.trim().toLowerCase():'';return (region==='all'||region===record.market)&&(!query||(record.name+' '+record.market+' ERP platform development co-creation '+record.purpose).toLowerCase().includes(query))}
function deployedAgentFragment(html){const template=document.createElement('template');template.innerHTML=html;return template}
const deployedAgentBaseFleetTable=fleetTable;
fleetTable=function(agents,compact=false){const original=deployedAgentBaseFleetTable(agents,compact),records=deployedAgentRecords().filter(record=>deployedAgentMatches(record,compact));if(!records.length)return original;const template=deployedAgentFragment(original),body=template.content.querySelector('.fleet-table tbody');if(!body)return original;body.querySelector('td.empty')?.closest('tr')?.remove();body.insertAdjacentHTML('afterbegin',records.map(record=>deployedAgentRow(record,compact)).join(''));return template.innerHTML};
function deployedAgentSimulationLabels(fragment){for(const button of fragment.querySelectorAll('[data-action="pause-fleet"]'))button.innerHTML=icon(state.fleetPaused?'play':'pause')+' '+(state.fleetPaused?'Resume simulated fleet':'Pause simulated fleet');for(const button of fragment.querySelectorAll('[data-action="deploy"]'))button.innerHTML=icon('plus')+' Simulate agent release'}
const deployedAgentBaseOverview=pages.overview;
pages.overview=function(...args){const original=deployedAgentBaseOverview(...args),records=deployedAgentRecords();if(!records.length)return original;const template=deployedAgentFragment(original),fragment=template.content,panel=fragment.querySelector('.control-panel,.topology-panel'),header=panel?.querySelector('.panel-header');if(header)header.insertAdjacentHTML('afterend',records.map(deployedAgentCard).join(''));const firstMetric=fragment.querySelector('.metrics-grid .metric .metric-top');if(firstMetric){const svg=firstMetric.querySelector('svg');firstMetric.textContent=isV2()?'Simulated runtimes':'Simulated agents';if(svg)firstMetric.append(svg)}const table=fragment.querySelector('.fleet-table:not(.runtime-table)'),footer=table?.closest('.panel')?.querySelector('.table-footer>span');if(footer){const shown=table.querySelectorAll('tbody tr[data-agent],tbody tr[data-deployed-agent]').length;footer.textContent=`Showing ${shown} of ${state.agents.length+records.length} inventory entries · ${records.length} ERP platform + ${state.agents.length} simulated agents`}deployedAgentSimulationLabels(fragment);return template.innerHTML};
const deployedAgentBaseFleet=pages.fleet;
pages.fleet=function(...args){const original=deployedAgentBaseFleet(...args),records=deployedAgentRecords();if(!records.length)return original;const template=deployedAgentFragment(original),fragment=template.content,table=fragment.querySelector('.fleet-table'),panel=table?.closest('.panel'),shown=table?.querySelectorAll('tbody tr[data-agent],tbody tr[data-deployed-agent]').length||0,reported=table?.querySelectorAll('tbody tr[data-deployed-agent]').length||0,subtitle=fragment.querySelector('.page-heading .subtitle');if(subtitle)subtitle.textContent=`${records.length} ERP platform in development and ${state.agents.length} simulated agent contracts. Performance and controls remain separate.`;for(const notice of fragment.querySelectorAll('.notice')){if(notice.textContent.includes('Select an agent'))notice.innerHTML=icon('info')+' Inspect Alfred’s reported product evidence or open a sample agent passport. Pause and release controls affect simulated agents only.';else if(notice.textContent.includes('Fleet controls express'))notice.innerHTML='Simulated fleet controls express desired state for sample runtimes. Alfred is in development, is not connected and cannot be controlled here.'}const count=panel?.querySelector('.panel-header p');if(count)count.textContent=`${shown} inventory ${shown===1?'entry':'entries'} in this view · ${reported} ERP ${reported===1?'platform':'platforms'} / ${shown-reported} simulated`;const footer=panel?.querySelector('.table-footer');if(footer)footer.innerHTML=`<span>${records.length+state.agents.length} listed overall · ${records.length} ERP platform + ${state.agents.length} simulated agents</span><span>Alfred performance metrics are not connected</span>`;deployedAgentSimulationLabels(fragment);return template.innerHTML};
function deployedAgentChrome(){const records=deployedAgentRecords(),filter=document.getElementById('region-filter');if(records.length)deployedAgentSimulationLabels(document.getElementById('main')||document);if(filter&&records.length){if(![...filter.options].some(option=>option.value==='DACH')){const option=document.createElement('option');option.value='DACH';option.textContent='DACH · reported market';filter.append(option)}filter.value=filterRegion}const source=document.querySelector('.operations-scope-detail');if(source&&records.length&&!source.querySelector('[data-reported-deployment-note]')){const note=document.createElement('p');note.dataset.reportedDeploymentNote='';note.textContent='Alfred is a DACH ERP platform in development and co-creation testing; the CPO reports no active customers. Hosting location and live settings remain unverified.';source.append(note)}}
const deployedAgentBaseRender=render;
render=function(...args){const result=deployedAgentBaseRender(...args);deployedAgentChrome();return result};
function deployedAgentInspect(id){
 const record=deployedAgentRecords().find(item=>item.id===id);if(!record)return false;
 openModal(`${modalHeader(record.name+' · ERP platform','CPO + CTO supplied evidence · '+record.market+' market')}
 <div class="reported-agent-passport">
 <div class="reported-passport-status"><span class="reported-agent-status">Development &amp; co-creation</span><span>Telemetry not connected</span></div>
 <p class="reported-passport-intro">The CPO describes Alfred as a full front-to-back ERP in expert and co-creation testing, with no active customers. This supersedes the earlier reported-deployment label. ZOS has no live operational connection.</p>
 <dl class="reported-agent-facts">
 <div><dt>Product scope · CPO</dt><dd>${esc(record.purpose)}.</dd></div>
 <div><dt>Commercial stage · CPO</dt><dd>0 active customers. ${esc(record.goToMarketTarget)}.</dd></div>
 <div><dt>Market</dt><dd>${esc(record.market)} · hosting location unconfirmed</dd></div>
 <div><dt>Accountable owner</dt><dd>Not provided</dd></div>
 </dl>
 <details class="reported-agent-evidence"><summary>Architecture &amp; model evidence</summary>
 <p><strong>CTO-supplied C1/C2:</strong> AWS ECS Fargate, private ERP Core with SoR Gateway, ERP MCP and tenant control plane; Aurora PostgreSQL with pooled tenants, forced RLS and a separate control schema. Amazon Cognito identity and asynchronous inbound/outbound integration paths are reported in the diagram, not verified in a running environment.</p>
 <p><strong>Repository report:</strong> OpenAI is the reported CoWork code default; <code>${esc(record.repositoryModelDefault)}</code> is a literal repository identifier, not a verified model-catalog entry. Surface-specific overrides and live settings remain unverified. Signature document processing uses a separate Bedrock path. Report references commit <code>${esc(record.repositoryCommit.slice(0,12))}</code>; the repository was not independently inspected.</p>
 <p><strong>Planned gateway:</strong> Kong with Bedrock and Fireworks; the CTO’s “before Christmas” target is not a deployment confirmation. Per-call identity and token traceability are planned capabilities.</p>
 </details>
 <details class="reported-agent-unknowns"><summary>Evidence still needed</summary><p>Accountable owner, runtime region, deployed versions, live model overrides, permissions and control contracts are not confirmed. Usage, spend, outcomes, health and customer ROI are not measured. Broad workflow friction is reported, but no ranked priorities or performance baselines were supplied.</p></details>
 <h3>Readiness path into ZOS</h3>
 <ol class="reported-agent-adoption">
 <li><strong>Confirm ownership &amp; scope</strong><span>Register the ERP platform and its distinct agent surfaces, tenants and accountable owners.</span></li>
 <li><strong>Verify the running environment</strong><span>Reconcile the supplied diagram and repository defaults with deployed versions and read-only telemetry.</span></li>
 <li><strong>Review policy &amp; evidence</strong><span>Assess each workflow’s data boundaries, EU AI Act applicability, permissions and human approvals.</span></li>
 <li><strong>Validate gateway &amp; identity</strong><span>Test per-call attribution, provider routes and token accounting before enabling governance.</span></li>
 <li><strong>Prove quality &amp; customer value</strong><span>Establish workflow baselines and measure accepted outcomes, review effort and total delivery cost.</span></li>
 <li><strong>Approve bounded rollout</strong><span>Authorize scoped capabilities, rollback and operator control only after readiness gates pass.</span></li>
 </ol>
 <div class="reported-agent-docs"><a class="trust-text-link" href="#alfred-v3" data-alfred-blueprint>Explore Alfred V3 →</a><a class="trust-text-link" href="#alfred" data-alfred-blueprint>Open Alfred blueprint →</a><a class="trust-text-link" href="${deployedAgentDocUrl('ALFRED-ARCHITECTURE.md')}" target="_blank" rel="noopener">Architecture &amp; evidence ↗</a><a class="trust-text-link" href="${deployedAgentDocUrl('ALFRED-ONBOARDING.md')}" target="_blank" rel="noopener">Readiness plan ↗</a></div>
 <p class="reported-passport-boundary">No live pause, deployment, model route, ERP action or memory connection is available for Alfred here. The six sample agents continue to be simulation-only.</p>
 </div><div class="modal-actions"><button class="button" data-action="close">Close</button></div>`);
 return true;
}
document.addEventListener('click',event=>{if(event.target.closest('[data-alfred-blueprint]'))closeModal();const item=event.target.closest('[data-deployed-agent]');if(item)deployedAgentInspect(item.dataset.deployedAgent)});
document.addEventListener('keydown',event=>{const item=event.target.closest('tr[data-deployed-agent]');if(item&&(event.key==='Enter'||event.key===' ')){event.preventDefault();deployedAgentInspect(item.dataset.deployedAgent)}});

// Render the initial deep link after this optional inventory extension is installed.
navigate();

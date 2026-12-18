// Explicit, reviewed fixture assessments for the existing positive-flow suites.
// Production defaults remain unresolved; the compliance suite tests that state.
export const complianceFixtureSource = `
    window.__seedReviewedCompliance = () => {
      if (typeof complianceProfile !== 'function') return;
      const subjects = ['workspace', ...(state.agents || []).map(a => 'agent:' + a.id)];
      subjects.forEach(subject => {
        const p = complianceProfile(subject);
        p.nexus = 'eu';
        p.role = 'both';
        p.purpose = subject === 'workspace' || /talent|shift/.test(subject) ? 'employment' : 'administrative';
        p.profiling = false;
        p.exceptionClaim = false;
        p.exceptionRationale = '';
        p.publicService = false;
        p.basis = complianceProfileBasis(p);
        p.evidence = Object.fromEntries(Object.keys(COMPLIANCE_EVIDENCE).map(key => [key, true]));
        delete p.invalidatedReason;
      });
      if (typeof ensureV2 === 'function') ensureV2();
      state.v2.sites.forEach(site => {
        site.complianceLease = { ruleset: COMPLIANCE_RULESET, acknowledgedAt: new Date().toISOString(), profile: structuredClone(complianceProfile()) };
      });
      save();
      render();
    };
`;
export function seedReviewedCompliance(window) {
  if (typeof window.__seedReviewedCompliance !== 'function') throw new Error('Compliance fixture hook must be evaluated with the application source.');
  window.__seedReviewedCompliance();
}

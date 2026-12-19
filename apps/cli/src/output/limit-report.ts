import type { Report } from "@codeheat/engine";

export const limitReport = (report: Report, limit: number): Report =>
  limit === 0
    ? report
    : {
        ...report,
        files: report.files.slice(0, limit),
        contracts: report.contracts.slice(0, limit),
        couplings: report.couplings.slice(0, limit),
        modules: report.modules.slice(0, limit),
        copyFamilies: report.copyFamilies.slice(0, limit),
        distantCouplings: report.distantCouplings.slice(0, limit),
        moduleCoupling: report.moduleCoupling.slice(0, limit),
        cliques: report.cliques.slice(0, limit),
        unstableInterfaces: report.unstableInterfaces.slice(0, limit),
        dependencyDirection: report.dependencyDirection.slice(0, limit),
      };

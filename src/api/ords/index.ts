/* ------------------------------------------------------------------ */
/*  ORDS adapter barrel.                                               */
/*                                                                     */
/*  Translates between the SICWO domain types and the Oracle ORDS      */
/*  modules (crbn-elements for identity/files, and the new sicwo       */
/*  subject-area module). Consumed by src/api/queries.ts.              */
/* ------------------------------------------------------------------ */

import * as identity from './identity';
import * as access from './access';
import * as roleAssignments from './roleAssignments';
import * as campaigns from './campaigns';
import * as stages from './campaignStages';
import * as creators from './creators';
import * as approvals from './approvals';
import * as tasks from './tasks';
import * as audit from './audit';
import * as ai from './ai';
import * as files from './files';

export const ords = {
  // identity / access
  getCurrentUser: identity.getCurrentUser,
  getPrimaryPlatformAccountId: identity.getPrimaryPlatformAccountId,
  listUsers: identity.listUsers,
  listDirectory: access.listDirectory,
  getBaseAccess: access.getBaseAccess,

  // workflow role assignments
  listRoleAssignments: roleAssignments.listRoleAssignments,
  listRolesForUser: roleAssignments.listRolesForUser,
  setUserRoles: roleAssignments.setUserRoles,
  listUsersByRole: roleAssignments.listUsersByRole,

  // campaigns
  listCampaigns: campaigns.listCampaigns,
  getCampaign: campaigns.getCampaign,
  createCampaign: campaigns.createCampaign,
  updateCampaign: campaigns.updateCampaign,
  archiveCampaign: campaigns.archiveCampaign,
  restoreCampaign: campaigns.restoreCampaign,
  deleteCampaign: campaigns.deleteCampaign,

  // stages
  listStages: stages.listStages,
  ensureStages: stages.ensureStages,
  updateStage: stages.updateStage,

  // creators
  listCreators: creators.listCreators,
  getCreator: creators.getCreator,
  createCreator: creators.createCreator,
  listCampaignCreators: creators.listCampaignCreators,
  addCampaignCreator: creators.addCampaignCreator,
  updateCampaignCreator: creators.updateCampaignCreator,

  // approvals
  listApprovals: approvals.listApprovals,
  getApproval: approvals.getApproval,
  createApproval: approvals.createApproval,
  decideApproval: approvals.decideApproval,

  // tasks
  listTasks: tasks.listTasks,
  createTask: tasks.createTask,
  updateTask: tasks.updateTask,
  deleteTask: tasks.deleteTask,

  // audit
  listAudit: audit.listAudit,
  logAudit: audit.logAudit,

  // AI (draft + audit/RAG)
  runAnalysis: ai.runAnalysis,
  listAnalyses: ai.listAnalyses,
  getAnalysis: ai.getAnalysis,
  setAnalysisStatus: ai.setAnalysisStatus,

  // files (upload + vectorize + linkage)
  uploadFile: files.uploadFile,
  linkFile: files.linkFile,
  listEntityFiles: files.listEntityFiles,
  listCampaignFiles: files.listCampaignFiles,
};

export type Ords = typeof ords;

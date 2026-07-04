import type { Approval, Campaign, CampaignStage } from '@/api/types';
import { Stage1Intake } from './Stage1Intake';
import { Stage2Kickoff } from './Stage2Kickoff';
import { GenericStagePanel } from './GenericStagePanel';

/** Dispatch to the stage-specific panel (Phase 1: Stages 1–2 built out). */
export function StagePanel(props: {
  campaign: Campaign;
  stage: CampaignStage;
  stages: CampaignStage[];
  approvals: Approval[];
}) {
  switch (props.stage.stageNo) {
    case 1:
      return <Stage1Intake {...props} />;
    case 2:
      return <Stage2Kickoff {...props} />;
    default:
      return <GenericStagePanel {...props} />;
  }
}

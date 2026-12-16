import { NoSsr } from "@mui/material";
import { PageTitle } from "@/components/pageTitle";
import AnalysisWorkspace from "@/sections/analysis/workspace";

/**
 * The board measures its container and the engine runs in workers, so this
 * workspace renders on the client only.
 */
export default function GameAnalysisPage() {
  return (
    <>
      <PageTitle title="Analysis" />
      <NoSsr>
        <AnalysisWorkspace />
      </NoSsr>
    </>
  );
}

import { NoSsr } from "@mui/material";
import { PageTitle } from "@/components/pageTitle";
import PuzzlesWorkspace from "@/sections/puzzles/PuzzlesPage";

/** The board measures its container and progress lives in IndexedDB: client only. */
export default function PuzzlesPage() {
  return (
    <>
      <PageTitle title="Puzzles" />
      <NoSsr>
        <PuzzlesWorkspace />
      </NoSsr>
    </>
  );
}

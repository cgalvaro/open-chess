import { NoSsr } from "@mui/material";
import { PageTitle } from "@/components/pageTitle";
import PlayWorkspace from "@/sections/play/workspace";

/**
 * The game against a bot. The board measures its container and the engines
 * run in workers, so this workspace renders on the client only.
 */
export default function PlayGamePage() {
  return (
    <>
      <PageTitle title="Play" />
      <NoSsr>
        <PlayWorkspace />
      </NoSsr>
    </>
  );
}

import { NoSsr } from "@mui/material";
import { PageTitle } from "@/components/pageTitle";
import BoardPlayground from "@/components/board/BoardPlayground";

export default function DevBoardPage() {
  return (
    <>
      <PageTitle title="Board playground" />
      <NoSsr>
        <BoardPlayground />
      </NoSsr>
    </>
  );
}

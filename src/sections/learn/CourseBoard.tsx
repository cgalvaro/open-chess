import { MiniBoard } from "@/components/ui";
import { COURSE_POSITIONS } from "@/lib/lessons/coursePositions";

/** The course at a glance: its own position, from the side you play. */
export function CourseBoard({
  courseId,
  title,
}: {
  courseId: string;
  title: string;
}) {
  const p = COURSE_POSITIONS[courseId];
  if (!p) return null;
  return (
    <MiniBoard
      fen={p.fen}
      orientation={p.orientation}
      size="100%"
      label={`A position from ${title}`}
    />
  );
}

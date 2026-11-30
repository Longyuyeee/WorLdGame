import { WEB_READING_PROFILE_INTERPOLATIONS, type WebReadingSequenceSegment as Segment } from "@world-studio/project-domain";
import { readingProfileCurvePolyline } from "./reading-profile-curves";

export function ReadingSegmentSummary({ rows }: { rows: readonly Segment[] | undefined }) {
  if (!rows?.length) return <>无速度段</>;
  return <div className="reading-method-segment-summary">{rows.map(row => {
    const mode = row.profileInterpolation && row.profileInterpolation !== "linear" ? WEB_READING_PROFILE_INTERPOLATIONS[row.profileInterpolation] : "", description = `${mode ? `${mode}；` : ""}${row.profile?.map(point => `${point.at / 10}%位置：${point.weight}%用时`).join("，")}`;
    return <div key={row.from}><span>第{row.from}→{row.to}步 {row.speed}%</span>{mode && <small>{mode}</small>}{row.profile ? <svg viewBox="0 0 1000 150" preserveAspectRatio="none" role="img" aria-label={`段内权重曲线：${description}`}><title>{description}</title><line x1="0" x2="1000" y1="100" y2="100" /><polyline points={readingProfileCurvePolyline(row.profile, row.profileInterpolation)} /></svg> : <small>平直曲线</small>}</div>;
  })}</div>;
}

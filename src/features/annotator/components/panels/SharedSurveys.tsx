import { useId, useState } from "react";
import Button from "@/shared/ui/Button";
import Field from "@/shared/ui/Field";
import { MAX_SURVEY_LOCATION_LENGTH, type SurveySummary } from "../../domain/sharedSurvey";
import type { SharedSurveysState } from "../../hooks/useSharedSurveys";

export default function SharedSurveys({ shared, canSave, busy }: {
  shared: SharedSurveysState;
  canSave: boolean;
  busy: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [creating, setCreating] = useState(false);
  const id = useId();
  const active = shared.active;
  const groups = new Map<string, SurveySummary[]>();
  for (const survey of expanded ? shared.surveys ?? [] : []) {
    const key = JSON.stringify([survey.site, survey.floor]);
    const group = groups.get(key);
    if (group) group.push(survey);
    else groups.set(key, [survey]);
  }
  function toggle() {
    setExpanded(!expanded);
    if (!expanded) void shared.refresh();
  }

  return (
    <div className="shared-surveys">
      <Button aria-expanded={expanded} aria-controls={id} onClick={toggle}>
        Shared surveys
      </Button>
      {expanded && (
        <div id={id}>
          {shared.pending && <p className="small muted" role="status">{shared.pending}</p>}
          {shared.feedback && (
            <p className={shared.feedback.error ? "notice" : "small muted"} role={shared.feedback.error ? "alert" : "status"}>
              {shared.feedback.message}
            </p>
          )}
          {canSave && active && (
            <Button disabled={busy} onClick={() => void shared.save(active, true)}>
              Save changes to shared survey
            </Button>
          )}
          {canSave && !creating && (
            <Button disabled={busy} onClick={() => setCreating(true)}>Save as new survey</Button>
          )}
          {canSave && creating && (
            <form onSubmit={async (event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              if (await shared.save({ site: String(fields.get("site")), floor: String(fields.get("floor")) })) {
                setCreating(false);
              }
            }}>
              <Field label="Site">
                <input name="site" required maxLength={MAX_SURVEY_LOCATION_LENGTH} defaultValue={shared.active?.site} />
              </Field>
              <Field label="Floor plan">
                <input name="floor" required maxLength={MAX_SURVEY_LOCATION_LENGTH} defaultValue={shared.active?.floor} />
              </Field>
              <div className="actions">
                <Button type="submit" disabled={busy}>Save new survey</Button>
                <Button disabled={busy} onClick={() => setCreating(false)}>Cancel</Button>
              </div>
            </form>
          )}
          <Button className="shared-survey-refresh" disabled={busy} onClick={() => void shared.refresh()}>
            Refresh surveys
          </Button>
          {shared.surveys?.length === 0 && <p className="small muted">No shared surveys yet.</p>}
          {[...groups].map(([key, group]) => (
            <section key={key}>
              <h3>{group[0].site} <span className="muted">/ {group[0].floor}</span></h3>
              <ul>
                {group.map((survey) => (
                  <li key={survey.id}>
                    <button className="shared-survey-row" type="button" disabled={busy} onClick={() => void shared.open(survey.id)}>
                      <strong>{survey.title}</strong>
                      <span className="small muted">
                        <time dateTime={survey.updatedAt}>
                          {new Date(survey.updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                        </time>
                        {survey.id === shared.active?.id && " · Open"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

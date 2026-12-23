# PROTOTYPE: Comparison view

Throwaway code. Never merge it to `main`.

**Question:** which structure best shows a pull request reviewer what a change to the dependencies
affects?

Run `pnpm dev`, then open `/?variant=D&data=tiny`. The dark bar at the bottom switches variant
(also `←` and `→`) and data set. Without `variant` in the URL you get the normal app.

- **A. Marked graph**: the whole graph, with everything not changed or Affected faded.
- **B. Impact only**: changed and Affected entities plus their direct Upstream entities, laid out on their own.
- **C. Change list**: a side panel of Changes. Picking one shows only its impact.
- **D. Condensed graph**: only changed entities, with Affected ones collapsed into groups that expand
  on click. Links that a longer path already implies are left out.
- **E. Impact summary**: no graph. Each changed entity, and the final entities its Changes reach.

**Feedback so far:** in A, B and C it isn't easy to see what changed; there is too much noise. D, E
and the "Structure only" filter are the response.

Edits outside this folder are marked `PROTOTYPE`.

**Verdict (2026-12-23):** D, the condensed graph. It starts from the Changes and collapses what they
affect, so a small pull request on a 500-entity graph draws about 5 nodes. A, B and C start from the
whole graph and leave the reader to find the Changes. E repeats itself when several Changes reach the
same entities.

**Added to D since:** likely renames as one Change, the final Affected entities first on a group's
card, and a button to show the full "after" graph.

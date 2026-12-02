# physics/

## Owns

Reusable solvers shared by more than one sim (empty for now). A solver used by one sim stays in
that sim's folder until a second sim needs it.

## May import

`gpu`, `schema` (enforced by depcruise).

## Rules

- Solvers record compute work into a pass they are given; they never submit or open passes.
- Solvers don't draw. What to draw is the sim's `Renderable`.

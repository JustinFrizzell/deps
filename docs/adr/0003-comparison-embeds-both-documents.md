# A Comparison embeds both Documents in the viewer file

A pull request reviewer needs to see what a change to the dependencies affects, but the viewer is one offline file with no git or network access (ADR 0001). So the pipeline supplies both versions: the "after" Document goes in the existing `deps-document` block, and the "before" Document goes in a second, optional block with its own placeholder. When both are filled in, the file opens straight into the Comparison, and the viewer works out the Changes itself.

## Considered options

- **Inject a ready-made list of Changes, or a patch**: rejected, because every pipeline would need to work out Changes itself, and the viewer could no longer decide what counts as one.
- **Put both Documents in one block, inside a wrapper object**: rejected, because it changes the format existing pipelines already write.

## Consequences

- Pipelines that inject only one Document keep working unchanged.
- The second block and its placeholder become a public format, so changing them later breaks pipelines.
- A Comparison file holds two Documents, so its data is about twice the size.

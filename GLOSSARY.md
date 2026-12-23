# Glossary

**Document**: The JSON the viewer displays: a root object with a required `entities` array, an optional `settings` object, and any other properties.

**Entity**: One item in the document's `entities` array, drawn as a node. Has a unique, case-sensitive, non-empty `name` with no leading or trailing whitespace, a `dependencies` array, an optional `description`, and any other properties.

**Dependency**: A directed link from an upstream entity to the entity that depends on it. Drawn left to right. Dependencies must not form a cycle. A dependency may name an entity the document doesn't list; that entity is an undocumented entity.

**Undocumented entity**: An entity named only in some entity's `dependencies`, with no entry in the document's `entities` array. It appears in the graph but has no description or properties of its own.
_Avoid_: missing entity, unknown dependency

**Upstream**: The entities a given entity depends on, directly or transitively.

**Downstream**: The entities that depend on a given entity, directly or transitively.

**Both directions**: An entity's **Upstream** and **Downstream** entities together.
_Avoid_: connected

**All connected**: Every entity reachable from a given entity by following **Dependency** links in either direction, forming its **Island**.

**Island**: A group of entities joined to each other by **Dependency** links in either direction, with no dependency linking them to any entity outside the group. A graph may have one or many; an entity with no dependencies and no dependents is an island of one.
_Avoid_: subgraph, cluster, component

**Display name**: The part of an entity's name after the last `.`. A known file extension (for example `.xlsx`) does not count as that `.`.

**Namespace**: The part of an entity's name before the last `.` used for its display name.

**Palette colour**: One of the six named colours an entity can be highlighted with: bronze, silver, gold, blue, purple and teal.

**Colour rule**: A rule in an ordered list that pairs match text with a **Palette colour**, together with whether it is enabled. Multiple rules may share the same **Palette colour**, and a document may have none. An **Entity** matches when its full name contains the text, ignoring case; blank or disabled rules match nothing, and when several rules match, the first in priority order wins.

**Settings**: The user's display preferences, such as colour rules and file extensions. Stored in the document's `settings` object, which only holds overrides of the defaults. The light/dark theme is not one of them; it is a preference of the browser.

**Applying**: Committing edited document JSON so the graph shows it. Edits have no effect until they are applied.

**Opening**: Replacing the applied document with one read from a file. The result is kept as **Local edits**; the **Original document** is unchanged.
_Avoid_: importing, loading

**Injection**: Embedding a document into the viewer's `.html` file so it opens with that document already loaded. Done by outside tooling, or by the viewer itself when the user downloads a copy of it containing the applied document.

**Original document**: The injected document, or the default document if nothing was injected. Reset to original returns to it, discarding local edits.

**Local edits**: Applied changes to the original document, kept in the browser so they survive a reload.

**Validation error**: A problem with the document that blocks applying it.

**Warning**: A likely mistake in the document, shown to the user but not blocking applying it. For example, a dependency that matches a documented entity apart from letter case, or the same dependency listed twice by one entity.

**Selected entity**: The entity the user last clicked. Trace modes act on it.

**Detail card**: The floating panel showing the details of one **Entity**, or of one **Affected group** in a **Comparison**: the last one hovered, unless the card is **Pinned** or being edited. It is independent of the **Selected entity**.

**Pinned**: Said of a **Detail card** that keeps showing the same entity or group when others are hovered.
_Avoid_: locked

**Trace mode**: One of **Upstream**, **Downstream**, **Both directions** or **All connected**. When on, it emphasises the **Selected entity** together with the entities matching that mode, all the way through the graph. At most one trace mode is on at a time.

**Focus**: A narrowed view of the graph showing only a chosen subset of **Entities** and the **Dependencies** between them, laid out on their own.
_Avoid_: isolate, filter

**Comparison**: A "before" **Document** and an "after" **Document** viewed together to show the **Changes** between them.
_Avoid_: diff

**Change**: One difference between the two documents in a **Comparison**: an **Entity** or **Dependency** added or removed, an entity's description or other properties altered, or an **Undocumented entity** becoming documented or the reverse. Formatting, the order of entities or dependencies, and **Settings** are not changes. A renamed entity is one removed and one added, unless it is **Likely renamed**.

**Likely renamed**: Said of an **Entity** in a **Comparison** that seems to be a removed entity under a new name, because the two have the same dependencies and the same dependents. Counted as one **Change**. Only ever likely, because an entity's name is its sole identity.

**Affected**: Said of an **Entity** in a **Comparison** that has no **Change** of its own but is **Downstream**, in either document, of one that could matter to it. Altered descriptions, likely renames, and entities becoming documented or undocumented, do not make others affected. When a dependency is added or removed, the entity that has the dependency is changed, and those downstream of it are affected.
_Avoid_: impacted

**Cause**: A changed **Entity** that makes others **Affected** and reaches them without passing through another cause.

**Affected group**: The **Affected** entities that share exactly the same **Causes**. Drawn as one node with a count until it is expanded.
_Avoid_: cluster

**Final entity**: An **Entity** that nothing else depends on, in at least one of the two documents in a **Comparison**, such as a dashboard or an export. It is where the effect of a **Change** ends.
_Avoid_: leaf, sink

**Condensed graph**: What a **Comparison** draws at first: the changed entities, both ends of every changed **Dependency**, and the **Affected groups**. The full graph is the whole of the "after" document instead.

**Structure only**: The setting of a **Comparison** that hides **Changes** to descriptions, other properties, and whether an entity is documented. Hidden changes make nothing **Affected**. On by default.

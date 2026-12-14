import type { QuartzTransformerPlugin } from "@quartz-community/types"
import type { Root, Heading, Code, List, ListItem, Paragraph, Link, Text } from "mdast"
import { visit } from "unist-util-visit"
import { toString } from "mdast-util-to-string"
import GithubSlugger from "github-slugger"

type HeadingEntry = { depth: number; text: string; slug: string }

export const ObsidianTOC: QuartzTransformerPlugin = () => ({
  name: "ObsidianTOC",
  markdownPlugins() {
    return [
      () => (tree: Root) => {
        const slugger = new GithubSlugger()
        const headings: HeadingEntry[] = []

        visit(tree, "heading", (node: Heading) => {
          const text = toString(node)
          headings.push({ depth: node.depth, text, slug: slugger.slug(text) })
        })

        if (headings.length === 0) return

        visit(tree, "code", (node: Code, index, parent) => {
          if (node.lang !== "table-of-contents") return
          if (parent == null || index == null) return
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          parent.children.splice(index, 1, buildTOCList(headings) as any)
        })
      },
    ]
  },
})

function makeListItem(text: string, slug: string): ListItem {
  const textNode: Text = { type: "text", value: text }
  const link: Link = { type: "link", url: `#${slug}`, title: null, children: [textNode] }
  const para: Paragraph = { type: "paragraph", children: [link] }
  return { type: "listItem", spread: false, children: [para] }
}

function buildTOCList(headings: HeadingEntry[]): List {
  const root: List = { type: "list", ordered: false, spread: false, children: [] }
  const stack: Array<{ depth: number; list: List }> = [{ depth: 0, list: root }]

  for (const h of headings) {
    const item = makeListItem(h.text, h.slug)

    while (stack.length > 1 && stack[stack.length - 1].depth >= h.depth) {
      stack.pop()
    }

    stack[stack.length - 1].list.children.push(item)

    const childList: List = { type: "list", ordered: false, spread: false, children: [] }
    item.children.push(childList)
    stack.push({ depth: h.depth, list: childList })
  }

  pruneEmpty(root)
  return root
}

function pruneEmpty(list: List): void {
  for (const item of list.children) {
    item.children = item.children.filter((child) => {
      if (child.type === "list") {
        pruneEmpty(child as List)
        return (child as List).children.length > 0
      }
      return true
    })
  }
}

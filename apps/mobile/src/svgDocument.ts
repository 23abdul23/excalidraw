// E03: the little of a DOM that the website's SVG export builds its SVG in
// (`exportScene` takes a document "outside the browser"), with the markup it
// gives. Android has no DOM.

const escapeText = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const escapeAttribute = (text: string) =>
  escapeText(text).replace(/"/g, "&quot;");

const toKebab = (name: string) =>
  name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);

class SvgNode {
  parentNode: SvgElement | null = null;
  constructor(readonly ownerDocument: SvgDocument, readonly nodeName: string) {}

  get outerHTML() {
    return "";
  }

  get textContent() {
    return "";
  }

  remove() {
    this.parentNode?.removeChild(this);
  }
}

class SvgText extends SvgNode {
  constructor(ownerDocument: SvgDocument, public data: string) {
    super(ownerDocument, "#text");
  }

  get outerHTML() {
    return escapeText(this.data);
  }

  get textContent() {
    return this.data;
  }
}

class SvgComment extends SvgText {
  get outerHTML() {
    return `<!--${this.data}-->`;
  }

  get textContent() {
    return "";
  }
}

class SvgElement extends SvgNode {
  childNodes: SvgNode[] = [];
  private attributes = new Map<string, string>();
  readonly style: Record<string, string> = {};
  readonly classList = {
    add: (...names: string[]) =>
      this.setAttribute(
        "class",
        [this.getAttribute("class"), ...names].filter(Boolean).join(" "),
      ),
  };

  get tagName() {
    return this.nodeName;
  }

  get id() {
    return this.getAttribute("id") ?? "";
  }

  set id(id: string) {
    this.setAttribute("id", id);
  }

  get children() {
    return this.childNodes.filter(
      (node): node is SvgElement => node instanceof SvgElement,
    );
  }

  get firstChild() {
    return this.childNodes[0] ?? null;
  }

  setAttribute(name: string, value: unknown) {
    this.attributes.set(name, String(value));
  }

  setAttributeNS(_namespace: string | null, name: string, value: unknown) {
    this.setAttribute(name, value);
  }

  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }

  hasAttribute(name: string) {
    return this.attributes.has(name);
  }

  removeAttribute(name: string) {
    this.attributes.delete(name);
  }

  appendChild<T extends SvgNode>(node: T) {
    node.remove();
    node.parentNode = this;
    this.childNodes.push(node);
    return node;
  }

  append(...nodes: (SvgNode | string)[]) {
    for (const node of nodes) {
      this.appendChild(
        typeof node === "string"
          ? this.ownerDocument.createTextNode(node)
          : node,
      );
    }
  }

  prepend(...nodes: SvgNode[]) {
    for (const node of [...nodes].reverse()) {
      node.remove();
      node.parentNode = this;
      this.childNodes.unshift(node);
    }
  }

  removeChild<T extends SvgNode>(node: T) {
    this.childNodes = this.childNodes.filter((child) => child !== node);
    node.parentNode = null;
    return node;
  }

  get textContent() {
    return this.childNodes.map((node) => node.textContent).join("");
  }

  set textContent(text: string) {
    this.childNodes.forEach((node) => (node.parentNode = null));
    this.childNodes = [];
    this.appendChild(this.ownerDocument.createTextNode(text));
  }

  /** only "#id" and tag names */
  querySelectorAll(selector: string): SvgElement[] {
    const matches = (element: SvgElement) =>
      selector.startsWith("#")
        ? element.id === selector.slice(1)
        : element.nodeName === selector;
    return this.children.flatMap((child) => [
      ...(matches(child) ? [child] : []),
      ...child.querySelectorAll(selector),
    ]);
  }

  querySelector(selector: string) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  get outerHTML(): string {
    const style = Object.entries(this.style)
      .map(([name, value]) => `${toKebab(name)}: ${value};`)
      .join(" ");
    const attributes = [
      ...this.attributes,
      ...(style ? [["style", style]] : []),
    ]
      .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
      .join("");
    return `<${this.nodeName}${attributes}>${this.childNodes
      .map((node) => node.outerHTML)
      .join("")}</${this.nodeName}>`;
  }
}

export class SvgDocument {
  createElementNS(_namespace: string | null, name: string) {
    return new SvgElement(this, name);
  }

  createElement(name: string) {
    return new SvgElement(this, name);
  }

  createTextNode(text: string) {
    return new SvgText(this, text);
  }

  createComment(text: string) {
    return new SvgComment(this, text);
  }
}

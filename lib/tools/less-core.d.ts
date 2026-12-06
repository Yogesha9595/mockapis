/* The Less compiler core (less/lib/less), used without the browser wrapper; see lib/tools/cssPreprocess.ts */
declare module "less/lib/less/index.js" {
  type LessRenderOptions = { javascriptEnabled?: boolean; math?: "always" | "parens-division" | "parens" | "strict"; strictUnits?: boolean }
  type LessInstance = { render(input: string, options?: LessRenderOptions): Promise<{ css: string }>; PluginLoader: new (...args: never[]) => object }
  const createLess: (environment?: unknown, fileManagers?: unknown, version?: string) => LessInstance
  export default createLess
}

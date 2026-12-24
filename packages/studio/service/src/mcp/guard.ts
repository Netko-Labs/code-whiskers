import { createLogger } from '@code-whiskers/logger'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { ToolFaultListener, ToolRegistry, ToolResult } from './types'
import { fail } from './utils'

const logger = createLogger('studio-mcp')

/**
 * A tool registered here that throws is logged and passed on, and the agent reads what to do. The
 * SDK alone answers with the error's own words, a query and its values included, and tells nobody.
 */
export function guardTools(server: McpServer, onFault: ToolFaultListener): ToolRegistry {
  return {
    registerTool(name, config, run) {
      const tool = server.registerTool(name, config, run)
      const { handler } = tool
      if (typeof handler !== 'function') return tool
      tool.handler = async (...args: unknown[]): Promise<ToolResult> => {
        try {
          return await Reflect.apply(handler, undefined, args)
        } catch (error) {
          logger.error({ err: String(error), tool: name }, 'a tool failed for a coding agent')
          onFault(error, name)
          return fail(
            `${name} failed inside CodeWhiskers, which has the reason in its log. Call it once more; if it fails again, stop and tell a person.`,
          )
        }
      }
      return tool
    },
  }
}

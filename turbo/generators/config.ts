import type { PlopTypes } from '@turbo/gen'

/**
 * ✧･ﾟ: *✧･ﾟ:* TURBO GENERATORS *:･ﾟ✧*:･ﾟ✧
 *
 * Custom generators for scaffolding new apps and shared libraries (◕‿◕✿)
 */

/** Where each folder of `templates/app-tanstack` lands in the repository. */
const APP_FOLDERS = {
  app: 'apps/{{ name }}',
  domain: 'packages/{{ name }}/domain',
  repository: 'packages/{{ name }}/repository',
  service: 'packages/{{ name }}/service',
  api: 'packages/{{ name }}/api',
  config: 'packages/configs/{{ name }}-config',
}

const wordsOf = (text: string) => text.split(/[-_\s]+/)

const pascalCase = (text: string) =>
  wordsOf(text)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('')

const camelCase = (text: string) => {
  const pascal = pascalCase(text)
  return pascal.charAt(0).toLowerCase() + pascal.slice(1)
}

const constantCase = (text: string) => wordsOf(text).join('_').toUpperCase()

const addFolder = (template: string, destination: string): PlopTypes.ActionType => ({
  type: 'addMany',
  destination: `{{ turbo.paths.root }}/${destination}`,
  base: `templates/${template}`,
  templateFiles: `templates/${template}/**/*`,
  globOptions: { dot: true },
})

const askForName = (thing: 'App' | 'Library') => ({
  type: 'input',
  name: 'name',
  message: `What is the name of the new ${thing.toLowerCase()}?`,
  validate: (input: string) => {
    if (!input || input.trim() === '') {
      return `${thing} name is required`
    }
    if (!/^[a-z][a-z0-9-]*$/.test(input)) {
      return `${thing} name must start with a letter and contain only lowercase letters, numbers, and hyphens`
    }
    return true
  },
})

const ADD_WORKSPACE: PlopTypes.ActionType = {
  type: 'modify',
  path: '{{ turbo.paths.root }}/package.json',
  transform: (content: string, answers: { name: string }) => {
    const pkg = JSON.parse(content)
    const workspace = `packages/${answers.name}/*`
    if (!pkg.workspaces.includes(workspace)) pkg.workspaces.push(workspace)
    return `${JSON.stringify(pkg, null, 2)}\n`
  },
}

export default function generator(plop: PlopTypes.NodePlopAPI): void {
  plop.setHelper('pascalCase', pascalCase)
  plop.setHelper('camelCase', camelCase)
  plop.setHelper('constantCase', constantCase)

  // Builds a Docker Compose "${VAR:-default}:container" port mapping. Written as a helper
  // because "${" + "{{ ... }}" would collide with Handlebars.
  plop.setHelper(
    'dockerPort',
    (name: string, envSuffix: string, hostDefault: string, container: string) =>
      `\${${constantCase(name)}_${envSuffix}:-${hostDefault}}:${container}`,
  )

  plop.setGenerator('app', {
    description:
      'Create a new application with domain, service, repository, api, and config packages',
    prompts: [askForName('App')],
    actions: [
      ...Object.entries(APP_FOLDERS).map(([folder, destination]) =>
        addFolder(`app-tanstack/${folder}`, destination),
      ),
      ADD_WORKSPACE,
    ],
  })

  plop.setGenerator('lib', {
    description: 'Create a new shared library in packages/shared/',
    prompts: [
      askForName('Library'),
      {
        type: 'input',
        name: 'description',
        message: 'Brief description of the library:',
        default: 'A shared library',
      },
    ],
    actions: [addFolder('shared-lib/lib', 'packages/shared/{{ name }}')],
  })
}

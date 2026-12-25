import { expect, test } from 'bun:test'
import { repositoriesQuery } from '@/integrations/studio-api'
import { renderPage } from '@/shared/render-page'
import { seedConsole } from '../../../shared/console-fixtures'
import { useScopeChoices } from './use-scope-choices'

test('the menu offers what belongs to the organization that is picked', async () => {
  const offeredAt = async (search: string) => {
    const offered: (string | null)[] = []
    const Menu = () => {
      offered.push(...useScopeChoices().repositories.map(({ value }) => value))
      return null
    }
    await renderPage(<Menu />, {
      search,
      seed: (queryClient) => {
        seedConsole(queryClient)
        queryClient.setQueryData(repositoriesQuery().queryKey, [
          { owner: 'acme', name: 'web' },
          { owner: 'umbrella', name: 'hive' },
        ] as never)
      },
    })
    return offered
  }
  expect(await offeredAt('')).toEqual(['umbrella/hive', 'acme/web'])
  expect(await offeredAt('?org=acme')).toEqual(['acme/web'])
  expect(await offeredAt('?org=acme&scope=acme/web')).toEqual(['acme/web'])
})

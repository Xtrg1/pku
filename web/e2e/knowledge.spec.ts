import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

const editor = (page: Page) => page.getByRole('textbox', { name: 'Content' })

/** Replaces the text the way a person would. `fill` sets the selection behind the editor's back. */
async function rewrite(page: Page, text: string) {
  await editor(page).press('ControlOrMeta+a')
  await page.keyboard.insertText(text)
}

/** Title and text of every article as it is in the database. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[][]>((resolve) => {
        const open = indexedDB.open('pku')
        open.onsuccess = () => {
          const all = open.result.transaction('articles').objectStore('articles').getAll()
          all.onsuccess = () => {
            resolve(all.result.map((a) => [a.title, a.body]))
            open.result.close()
          }
        }
      }),
  )

async function newArticle(page: Page, title: string, body = '') {
  await page.goto('/')
  await page.getByRole('button', { name: 'New article' }).click()
  await page.getByRole('textbox', { name: 'Title' }).fill(title)
  if (body) {
    await editor(page).click()
    await page.keyboard.insertText(body)
  }
  await expect.poll(() => stored(page)).toContainEqual([title, body])
  return page.url()
}

async function openDiscipline(page: Page, name: string) {
  await page.goto('/')
  await page.getByRole('region', { name: 'Disciplines' }).getByRole('link', { name }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

async function addSubtopic(page: Page, name: string) {
  await page.getByRole('button', { name: 'New subtopic' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.keyboard.press('Enter')
  await page.getByRole('main').getByRole('region', { name: 'Subtopics' }).getByRole('link', { name }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

const action = async (page: Page, topic: string, name: string) => {
  await page.getByRole('button', { name: `Actions for ${topic}` }).last().click()
  await page.getByRole('menuitem', { name }).click()
}

test('topics nest, get renamed, move and come back from the trash', async ({ page }) => {
  await openDiscipline(page, 'Mathematics')
  await addSubtopic(page, 'Algebra')
  await addSubtopic(page, 'Groups')
  await addSubtopic(page, 'Finite groups')
  await action(page, 'Finite groups', 'Rename')
  await page.getByRole('textbox', { name: 'Name' }).fill('Simple groups')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Simple groups' })).toBeVisible()

  await action(page, 'Simple groups', 'Move to another topic')
  await page.getByRole('combobox', { name: 'Topic' }).selectOption({ label: await page.locator('option', { hasText: 'Physics' }).first().innerText() })
  await page.getByRole('button', { name: 'Move', exact: true }).click()
  await expect(page.getByRole('navigation', { name: /breadcrumb|path/i }).getByRole('link', { name: 'Physics' })).toBeVisible()

  await action(page, 'Simple groups', 'Move to trash')
  await expect(page.getByRole('heading', { level: 1, name: 'Physics' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('main').getByRole('region', { name: 'Subtopics' }).getByRole('link', { name: 'Simple groups' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('main').getByRole('region', { name: 'Subtopics' }).getByRole('link', { name: 'Simple groups' })).toBeVisible()
})

test('an article saves itself and reads as formatted text', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New article' }).click()
  await page.getByRole('textbox', { name: 'Title' }).fill('Энтропия va tartib')
  await editor(page).click()
  await page.keyboard.insertText('Bu **muhim** fikr.\n\n$$\nS = k \\ln W\n$$\n\n<img src=x onerror="document.title=1">\n\n[x](javascript:alert(1))')
  await expect.poll(async () => (await stored(page))[0]?.[1]).toContain('muhim')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Энтропия va tartib' })).toBeVisible()
  await page.getByRole('radio', { name: 'Read' }).click()
  await expect(page.locator('.reading strong')).toHaveText('muhim')
  await expect(page.locator('.reading .katex-display')).toBeVisible()
  await expect(page.locator('.reading img')).toHaveCount(0)
  await expect(page.locator('.reading a[href^="javascript"]')).toHaveCount(0)
  await expect(page).toHaveTitle('Энтропия va tartib | PKU')
})

test('text typed just before leaving is kept', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New article' }).click()
  await page.getByRole('textbox', { name: 'Title' }).fill('Last words')
  await page.getByRole('link', { name: /Command Center|Home/ }).first().click()
  await expect(page.getByRole('main').getByRole('link', { name: 'Last words' })).toBeVisible()
})

test('the toolbar formats the selected text', async ({ page }) => {
  await newArticle(page, 'Format', 'word')
  await editor(page).press('ControlOrMeta+a')
  await page.getByRole('button', { name: 'Bold' }).click()
  await expect(editor(page)).toHaveText('**word**')
  await page.getByRole('button', { name: 'Bold' }).click()
  await page.getByRole('button', { name: 'Bulleted list' }).click()
  await expect(editor(page)).toHaveText('- word')
  await editor(page).press('ControlOrMeta+z')
  await expect(editor(page)).not.toHaveText('- word')
})

test('articles link both ways, and a missing one is shown as missing', async ({ page }) => {
  const target = await newArticle(page, 'Entropy', 'Disorder.')
  await newArticle(page, 'Heat')
  await editor(page).click()
  await page.keyboard.type('See [[entr')
  await page.getByRole('option', { name: 'Entropy' }).click()
  await page.keyboard.type(' and [[Brand new')
  await page.getByRole('option', { name: 'Create “Brand new”' }).click()
  const details = page.getByRole('complementary', { name: 'Details' })
  await expect(details.getByRole('link', { name: 'Entropy' })).toBeVisible()
  await expect(details.getByRole('link', { name: 'Brand new' })).toBeVisible()
  await expect(editor(page)).toHaveText('See [Entropy] and [Brand new]')
  await page.getByRole('radio', { name: 'Read' }).click()
  await page.locator('.reading').getByRole('link', { name: 'Entropy' }).click()
  await expect(page).toHaveURL(target)
  await expect(details.getByRole('link', { name: 'Heat' })).toBeVisible()
  await page.getByRole('button', { name: 'Move to trash' }).click()
  await expect(page).toHaveURL('/wiki')
  await page.goto('/')
  await page.getByRole('main').getByRole('link', { name: 'Heat' }).first().click()
  await expect(page.locator('.reading').getByTitle('This article is missing or in the trash')).toHaveText('Entropy')
})

test('tags, status and topic are kept and lead back to the article', async ({ page }) => {
  await newArticle(page, 'Prime numbers', 'Two, three, five.')
  const details = page.getByRole('complementary', { name: 'Details' })
  await details.getByRole('combobox', { name: 'Add a tag' }).fill('exam')
  await page.keyboard.press('Enter')
  await details.getByLabel('Learning status').selectOption('Learning')
  await details.getByLabel('Topic').selectOption({ label: await details.locator('option', { hasText: 'Mathematics' }).first().innerText() })
  await page.getByRole('button', { name: 'Add to favorites' }).click()
  await expect(page.getByRole('button', { name: 'Remove from favorites' })).toBeVisible()
  await page.reload()
  await expect(details.getByLabel('Learning status')).toHaveValue('learning')
  await details.getByRole('link', { name: 'exam' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tag: exam' })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: /Prime numbers/ }).click()
  await openDiscipline(page, 'Mathematics')
  await expect(page.getByRole('main').getByRole('link', { name: /Prime numbers/ })).toBeVisible()
})

for (const [choice, stays, goes] of [
  ['Keep my text', 'mine', 'theirs'],
  ['Use the other text', 'theirs', 'mine'],
] as const) {
  test(`two tabs never overwrite each other: ${choice}`, async ({ page, context }) => {
    const url = await newArticle(page, 'Shared', 'start')
    const other = await context.newPage()
    await other.goto(url)
    await other.getByRole('radio', { name: 'Write' }).click()
    // Holds back this tab's autosave (its only 500 ms timer) while the other tab saves.
    await page.evaluate(() => {
      const real = window.setTimeout
      const held: (() => void)[] = []
      const fake = (run: () => void, delay?: number) => (delay === 500 ? held.push(run) && 0 : real(run, delay))
      Object.assign(window, { setTimeout: fake, release: () => held.splice(0).forEach((run) => run()) })
    })
    await rewrite(page, 'mine')
    await rewrite(other, 'theirs')
    await expect.poll(() => stored(page)).toContainEqual(['Shared', 'theirs'])
    await page.evaluate(() => (window as unknown as { release: () => void }).release())
    const alert = page.getByRole('alert').filter({ hasText: 'changed in another tab' })
    await expect(alert).toBeVisible()
    await expect(editor(other)).toHaveText('theirs')
    await page.getByRole('button', { name: choice }).click()
    await expect(alert).toHaveCount(0)
    await expect(editor(page)).toHaveText(stays)
    await expect(editor(other)).toHaveText(stays)
    await page.getByRole('button', { name: 'Version history' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: /From another tab/ }).click()
    await expect(dialog.locator('del')).toHaveText(goes)
    await expect(dialog.locator('ins')).toHaveText(stays)
  })
}

test('an earlier version can be compared and restored', async ({ page }) => {
  await newArticle(page, 'Versions', 'first draft')
  await page.getByRole('button', { name: 'Version history' }).click()
  await page.getByRole('button', { name: 'Save a version now' }).click()
  await expect(page.getByRole('dialog').getByText('Saved by you')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await rewrite(page, 'second draft')
  await expect.poll(() => stored(page)).toContainEqual(['Versions', 'second draft'])
  await page.getByRole('button', { name: 'Version history' }).click()
  await expect(page.getByRole('dialog').locator('del')).toHaveText('first')
  await expect(page.getByRole('dialog').locator('ins')).toHaveText('second')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Restore this version' }).click()
  await expect(editor(page)).toHaveText('first draft')
  await page.reload()
  await page.getByRole('button', { name: 'Version history' }).click()
  await expect(page.getByRole('dialog').getByText('Before a restore')).toBeVisible()
})

test('search finds articles and topics from the keyboard', async ({ page }) => {
  await newArticle(page, 'Fotosintez', 'Yorug‘lik energiyasi xloroplastda ishlatiladi.')
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  const box = page.getByRole('combobox', { name: 'Search' })
  await box.fill('xloroplas')
  await expect(page.getByRole('option', { name: /Fotosintez/ })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await box.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Fotosintez' })).toBeVisible()
  await page.getByRole('button', { name: 'Search' }).filter({ visible: true }).click()
  await box.fill('physics')
  await box.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Physics' })).toBeVisible()
})

test('the trash restores one article and erases another for good', async ({ page }) => {
  for (const title of ['Keep me', 'Erase me']) {
    await newArticle(page, title, 'text')
    await page.getByRole('button', { name: 'Move to trash' }).click()
    await expect(page).toHaveURL('/wiki')
  }
  await page.goto('/trash')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  const row = (name: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: name })
  await row('Keep me').getByRole('button', { name: /Restore/ }).click()
  await expect(row('Keep me')).toHaveCount(0)
  await row('Erase me').getByRole('button', { name: /Erase/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Erase/ }).click()
  await expect(page.getByText('The trash is empty.')).toBeVisible()
  await page.goto('/wiki/unsorted')
  await expect(page.getByRole('main').getByRole('link', { name: /Keep me/ })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: /Erase me/ })).toHaveCount(0)
})

test('a backup brings everything back in an empty browser', async ({ page, browser }, info) => {
  await newArticle(page, 'Precious', 'Do not lose this.')
  await page.goto('/settings')
  const waiting = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download', exact: true }).click()
  const file = info.outputPath('backup.zip')
  const download = await waiting
  expect(download.suggestedFilename()).toMatch(/\.zip$/)
  await download.saveAs(file)
  await expect(page.getByText('Last backup:')).toBeVisible()

  const context = await browser.newContext()
  const fresh = await context.newPage()
  await fresh.goto('/settings')
  const input = fresh.locator('input[type=file]')
  await input.setInputFiles({ name: 'photo.zip', mimeType: 'application/zip', buffer: Buffer.from('not a zip') })
  await expect(fresh.getByText('This is not a PKU backup.')).toBeVisible()
  await input.setInputFiles({ name: 'backup.zip', mimeType: 'application/zip', buffer: await readFile(file) })
  await expect(fresh.getByText('1 new articles will be added')).toBeVisible()
  await fresh.getByRole('dialog').getByRole('button', { name: 'Restore' }).click()
  await expect(fresh.getByText('Backup restored')).toBeVisible()
  await fresh.goto('/wiki/unsorted')
  await fresh.getByRole('main').getByRole('link', { name: /Precious/ }).click()
  await expect(fresh.locator('.reading')).toHaveText('Do not lose this.')
  await context.close()
})

test('writing works without internet', async ({ page, context }) => {
  await page.goto('/settings')
  await expect(page.getByText('Ready. PKU opens on this device')).toBeVisible()
  await context.setOffline(true)
  await newArticle(page, 'On a train', '$$E = mc^2 \\Bigg( \\sum x \\Bigg)$$')
  await page.reload()
  await page.getByRole('radio', { name: 'Read' }).click()
  await expect(page.locator('.reading .katex')).toBeVisible()
})

test('an article page is accessible in both modes and fits the screen', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await newArticle(page, 'A'.repeat(120), `# Long\n\n${'word'.repeat(60)}\n\n| a | b |\n|---|---|\n| ${'c'.repeat(200)} | d |\n\n- [ ] task\n\n$$\\Bigg(\\bigg(\\Big(\\sum x\\Big)\\bigg)\\Bigg)$$\n\n\`\`\`\n${'code '.repeat(80)}\n\`\`\``)
  for (const mode of ['Write', 'Read']) {
    await page.getByRole('radio', { name: mode }).click()
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => [v.id, v.nodes.map((n) => n.html)])).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  expect(errors).toEqual([])
})

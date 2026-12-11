import { expect, Locator, Page } from '@playwright/test'

export class TopicCard {
  readonly page: Page
  readonly name: string
  readonly isMobile: boolean
  readonly card: Locator

  constructor(page: Page, name: string, isMobile: boolean) {
    this.page = page
    this.name = name
    this.isMobile = isMobile
    this.card = this.page.getByRole('article', { name, exact: true })
  }

  private get tabSelect() {
    return this.card.getByRole('combobox')
  }

  async hasPrimaryContent({ body, datePrefix }: { body: string; datePrefix: string }) {
    await expect(this.card.getByRole('paragraph').first()).toContainText(body)
    await expect(this.card.getByRole('heading', { level: 4 })).toContainText(datePrefix)
    await expect(this.card.getByAltText('Mocked alt text - Refer to tabular data.')).toBeVisible()
  }

  async hasTabs(names: string[]) {
    if (this.isMobile) {
      const options = this.tabSelect.getByRole('option')
      await expect(options).toHaveCount(names.length)
      await expect(options).toHaveText(names)
      return
    }

    await expect(this.card.getByRole('tab')).toHaveCount(names.length)

    for (const name of names) {
      await expect(this.card.getByRole('tab', { name, exact: true })).toBeVisible()
    }
  }

  async hasActiveTab(name: string) {
    if (this.isMobile) {
      await expect(this.tabSelect.locator('option:checked')).toHaveText(name)
      return
    }

    await expect(this.card.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true')
  }

  async switchToTab(name: string) {
    if (this.isMobile) {
      await this.tabSelect.selectOption({ label: name })
      return
    }

    await this.card.getByRole('tab', { name, exact: true }).click()
    await this.hasActiveTab(name)
  }

  async hasTabularDataTabContent() {
    await this.switchToTab('Tabular data')
    await expect(this.card.getByRole('table')).toBeVisible()
  }

  async hasDownloadTabContent() {
    await this.switchToTab('Download')

    await expect(this.card.getByRole('heading', { name: 'Download data', level: 3 })).toBeVisible()
    await expect(this.card.getByRole('button', { name: 'Download' })).toBeVisible()
  }

  async hasAboutTabContent({ aboutText }: { aboutText: string }) {
    await this.switchToTab('About')
    await expect(this.card.getByText(aboutText)).toBeVisible()
  }
}

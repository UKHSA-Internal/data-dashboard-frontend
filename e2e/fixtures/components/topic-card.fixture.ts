import { expect, Locator, Page } from '@playwright/test'

export class TopicCard {
  readonly page: Page
  readonly name: string
  readonly card: Locator

  constructor(page: Page, name: string) {
    this.page = page
    this.name = name
    this.card = this.page.getByRole('article', { name, exact: true })
  }

  async hasPrimaryContent({ body, datePrefix }: { body: string; datePrefix: string }) {
    await expect(this.card.getByRole('paragraph').first()).toContainText(body)
    await expect(this.card.getByRole('heading', { level: 4 })).toContainText(datePrefix)
    await expect(this.card.getByAltText('Mocked alt text - Refer to tabular data.')).toBeVisible()
  }

  async hasTabs(names: string[]) {
    await expect(this.card.getByRole('tab')).toHaveCount(names.length)

    for (const name of names) {
      await expect(this.card.getByRole('tab', { name, exact: true })).toBeVisible()
    }
  }

  async hasActiveTab(name: string) {
    await expect(this.card.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true')
  }

  async switchToTab(name: string) {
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

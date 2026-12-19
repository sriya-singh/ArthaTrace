import {expect,type Page} from '@playwright/test'

export async function transactions(page:Page) {
  await page.getByRole('button',{name:'Transactions',exact:true}).click()
}

export async function addRule(page:Page,name:string,alias:string,category:string,child:string) {
  await page.getByRole('button',{name:'Merchant Manager'}).click()
  const dialog=page.getByRole('dialog')
  await expect(dialog.getByText(/Built-in v1/)).toHaveCount(0)
  await dialog.getByRole('button',{name:'Add merchant',exact:true}).click()
  await dialog.getByLabel('Merchant name').fill(name)
  await dialog.getByLabel('Aliases').fill(alias)
  await dialog.getByRole('combobox',{name:'Category',exact:true}).selectOption(category)
  await dialog.getByLabel('Subcategory').selectOption({label:child})
  await dialog.getByText('Save merchant').click()
  await expect(dialog.getByText('Merchant saved')).toBeVisible()
  await dialog.getByLabel('Close manager').click()
}

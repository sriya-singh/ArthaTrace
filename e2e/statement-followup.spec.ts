import {test,expect} from '@playwright/test'
import {sample} from './sample'
import {transactions} from './workspace'

for(const vault of [false,true]) test('Later statements reuse aliases and support combining suggestions in '+(vault?'vault':'private'),async({page})=>{
  await page.setViewportSize({width:vault?1280:360,height:720})
  await page.goto(vault?'/#/vault':'/#/private')
  const pass='synthetic statement followup'
  if(vault) {
    await page.getByLabel('New vault passphrase').fill(pass)
    await page.getByLabel('Confirm passphrase').fill(pass)
    await page.getByRole('button',{name:'Create vault',exact:true}).click()
  }
  await page.getByLabel('Account nickname').fill('Synthetic')
  await page.getByText('Add account',{exact:true}).click()
  const dialog=page.getByRole('dialog')
  async function upload(names:string[],start:number) {
    const opening=50000-start*500
    const picker=page.getByLabel('Choose PDF')
    await expect(picker).toBeEnabled()
    await picker.setInputFiles(await sample(names.map((_,i)=>String(opening-(i+1)*500)),start,names))
    await page.getByRole('button',{name:/Review import/}).click()
    await dialog.getByLabel('Opening balance ₹').fill(String(opening))
    await dialog.getByLabel('Closing balance ₹').fill(String(opening-names.length*500))
    await dialog.getByText('Approve and commit').click()
    await expect(page.getByRole('heading',{name:'Transaction explorer'})).toHaveCount(0)
    await page.getByRole('button',{name:'Review 1 merchant suggestion',exact:true}).click()
  }
  await upload(['POS/Cedar Books','POS/Cedar Books'],1)
  await dialog.getByRole('group',{name:'CEDAR BOOKS'}).getByText('Add merchant').click()
  await dialog.getByLabel('Merchant name').fill('Cedar Publishing')
  await dialog.getByRole('combobox',{name:'Category',exact:true}).selectOption('Education')
  await dialog.getByLabel('Apply to earlier').check()
  await dialog.getByText('Save merchant').click()
  await dialog.getByText('Confirm changes').click()
  await expect(dialog.getByText(/Changes saved/)).toBeVisible()
  await dialog.getByLabel('Close manager').click()
  if(vault) {
    await page.reload()
    await page.getByLabel('Vault passphrase',{exact:true}).fill(pass)
    await page.getByRole('button',{name:'Unlock vault',exact:true}).click()
  }
  await upload(['POS/Cedar Books','POS/Cedar Publishing','POS/Pine Books','POS/Pine Books','POS/Cedar Books','POS/Cedar Publishing','POS/Pine Books'],3)
  await expect(dialog.getByLabel('Select CEDAR BOOKS')).toHaveCount(0)
  await dialog.getByLabel('Select PINE BOOKS').check()
  await dialog.getByLabel('Combine with existing merchant').selectOption({index:1})
  await expect(dialog.getByText(/3 earlier transactions/)).toBeVisible()
  const confirm=dialog.getByText('Confirm changes')
  await expect(confirm).toBeInViewport({ratio:1})
  await dialog.locator('.approval-body').evaluate(el=>el.scrollTop=el.scrollHeight)
  await expect(confirm).toBeInViewport({ratio:1})
  await confirm.click()
  await expect(dialog.getByText(/Changes saved/)).toBeVisible()
  await dialog.getByLabel('Close manager').click()
  await transactions(page)
  await expect(page.getByRole('button',{name:'Cedar Publishing',exact:true})).toHaveCount(9)
  await expect(page.getByRole('table').getByText('Education',{exact:true})).toHaveCount(9)
})

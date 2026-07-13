'use client'

import { useEffect, useMemo, useState, useActionState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Category, Product, ProductType } from '@/lib/types'
import { normalizeDropboxRawUrl, PRODUCT_IMAGE_LIMIT } from '@/lib/admin/product-images'
import { saveProductAction, type SaveProductState } from '@/lib/actions/admin-products'

const initialState: SaveProductState = { error: null }

function blankImageSlots(count: number): string[] {
  return Array.from({ length: count }, () => '')
}

export function ProductEditorForm({
  product,
  categories,
}: {
  product: Product | null
  categories: Category[]
}) {
  const [productType, setProductType] = useState<ProductType>(product?.product_type ?? 'PHYSICAL')
  const [images, setImages] = useState<string[]>(
    product?.images?.length ? product.images : blankImageSlots(3),
  )
  const [state, formAction, isPending] = useActionState(saveProductAction, initialState)

  useEffect(() => {
    setImages((current) => {
      const next = current.slice(0, PRODUCT_IMAGE_LIMIT)
      return next.length > 0 ? next : ['']
    })
  }, [productType])

  useEffect(() => {
    if (product?.images?.length) {
      setImages(
        product.images.slice(
          0,
          PRODUCT_IMAGE_LIMIT,
        ),
      )
    }
  }, [product])

  const maxImages = PRODUCT_IMAGE_LIMIT
  const canAddMore = images.length < maxImages
  const title = useMemo(() => (product ? 'Edit Product' : 'Add Product'), [product])

  function updateImage(index: number, value: string) {
    setImages((current) => current.map((image, i) => (i === index ? value : image)))
  }

  function addImage() {
    if (!canAddMore) return
    setImages((current) => [...current, ''])
  }

  function removeImage(index: number) {
    setImages((current) => {
      const next = current.filter((_, i) => i !== index)
      return next.length > 0 ? next : ['']
    })
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-6">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Use this form to add a new product or update an existing one.
        </p>
      </div>

      <form action={formAction} className="space-y-6">
        <input type="hidden" name="id" value={product?.id ?? 'new'} />

        <Card>
          <CardHeader>
            <CardTitle>Basic details</CardTitle>
            <CardDescription>Name, slug, pricing, and visibility.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <Label htmlFor="name">Product name</Label>
              <Input id="name" name="name" defaultValue={product?.name ?? ''} required />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" name="slug" defaultValue={product?.slug ?? ''} required />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="category_id">Category</Label>
              <select
                id="category_id"
                name="category_id"
                defaultValue={product?.category_id ?? ''}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" name="description" defaultValue={product?.description ?? ''} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="product_type">Product type</Label>
              <select
                id="product_type"
                name="product_type"
                value={productType}
                onChange={(e) => setProductType(e.target.value as ProductType)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="PHYSICAL">Physical</option>
                <option value="DIGITAL">Digital</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="weight">Weight (kg)</Label>
              <Input
                id="weight"
                name="weight"
                type="number"
                step="0.01"
                min="0"
                defaultValue={product?.weight ?? ''}
                disabled={productType !== 'PHYSICAL'}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="base_price">Base price</Label>
              <Input
                id="base_price"
                name="base_price"
                type="number"
                min="0"
                defaultValue={product?.base_price ?? ''}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="discount_price">Discount price</Label>
              <Input
                id="discount_price"
                name="discount_price"
                type="number"
                min="0"
                defaultValue={product?.discount_price ?? ''}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="discount_start_date">Discount start</Label>
              <Input
                id="discount_start_date"
                name="discount_start_date"
                type="datetime-local"
                defaultValue={product?.discount_start_date ? product.discount_start_date.slice(0, 16) : ''}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="discount_end_date">Discount end</Label>
              <Input
                id="discount_end_date"
                name="discount_end_date"
                type="datetime-local"
                defaultValue={product?.discount_end_date ? product.discount_end_date.slice(0, 16) : ''}
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input
                id="is_active"
                name="is_active"
                type="checkbox"
                defaultChecked={product?.is_active ?? true}
                className="size-4 rounded border-input"
              />
              <Label htmlFor="is_active">Active</Label>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input
                id="is_featured"
                name="is_featured"
                type="checkbox"
                defaultChecked={product?.is_featured ?? false}
                className="size-4 rounded border-input"
              />
              <Label htmlFor="is_featured">Featured</Label>
            </div>
          </CardContent>
        </Card>

        {productType === 'PHYSICAL' ? (
          <Card>
            <CardHeader>
              <CardTitle>Physical inventory</CardTitle>
              <CardDescription>Stock controls and the product image URLs.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="stock_quantity">Stock quantity</Label>
                <Input
                  id="stock_quantity"
                  name="stock_quantity"
                  type="number"
                  min="0"
                  defaultValue={product?.stock_quantity ?? 0}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="low_stock_threshold">Low stock threshold</Label>
                <Input
                  id="low_stock_threshold"
                  name="low_stock_threshold"
                  type="number"
                  min="0"
                  defaultValue={product?.low_stock_threshold ?? 5}
                />
              </div>

              <div className="md:col-span-2 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium">Product images</h3>
                    <p className="text-sm text-muted-foreground">
                      Paste Dropbox links or any public image URL. Dropbox links will be converted to `raw=1`.
                    </p>
                  </div>
                  <Button type="button" variant="secondary" onClick={addImage} disabled={!canAddMore}>
                    <Plus className="size-4" />
                    Add another image
                  </Button>
                </div>

                <div className="space-y-3">
                  {images.map((image, index) => (
                    <div key={index} className="flex gap-2">
                      <Input
                        name="images"
                        value={image}
                        onChange={(e) => updateImage(index, e.target.value)}
                        onBlur={(e) => updateImage(index, normalizeDropboxRawUrl(e.target.value))}
                        placeholder="https://www.dropbox.com/scl/fi/...&dl=0"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => removeImage(index)}
                        disabled={images.length === 1}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-muted-foreground">
                  Products can have at most {PRODUCT_IMAGE_LIMIT} image URLs.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Digital delivery</CardTitle>
              <CardDescription>Configure Game ID fields and delivery instructions.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="digital_delivery_type">Delivery type</Label>
                <select
                  id="digital_delivery_type"
                  name="digital_delivery_type"
                  defaultValue={product?.digital_delivery_type ?? ''}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Select type</option>
                  <option value="GAME_ITEM">Game Item</option>
                  <option value="GIFT_CARD">Gift Card</option>
                  <option value="ACCOUNT">Account</option>
                  <option value="CODE">Code</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-7">
                <input
                  id="requires_game_id"
                  name="requires_game_id"
                  type="checkbox"
                  defaultChecked={product?.requires_game_id ?? false}
                  className="size-4 rounded border-input"
                />
                <Label htmlFor="requires_game_id">Requires Game ID</Label>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="game_id_label">Game ID label</Label>
                <Input
                  id="game_id_label"
                  name="game_id_label"
                  defaultValue={product?.game_id_label ?? ''}
                  disabled={!productType || productType === 'PHYSICAL'}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="game_id_placeholder">Game ID placeholder</Label>
                <Input
                  id="game_id_placeholder"
                  name="game_id_placeholder"
                  defaultValue={product?.game_id_placeholder ?? ''}
                  disabled={!productType || productType === 'PHYSICAL'}
                />
              </div>

              <div className="md:col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="digital_instructions">Delivery instructions</Label>
                <Textarea
                  id="digital_instructions"
                  name="digital_instructions"
                  defaultValue={product?.digital_instructions ?? ''}
                />
              </div>

              <div className="md:col-span-2 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium">Product images</h3>
                    <p className="text-sm text-muted-foreground">
                      Paste Dropbox links or any public image URL. Dropbox links will be converted to `raw=1`.
                    </p>
                  </div>
                  <Button type="button" variant="secondary" onClick={addImage} disabled={!canAddMore}>
                    <Plus className="size-4" />
                    Add another image
                  </Button>
                </div>

                <div className="space-y-3">
                  {images.map((image, index) => (
                    <div key={index} className="flex gap-2">
                      <Input
                        name="images"
                        value={image}
                        onChange={(e) => updateImage(index, e.target.value)}
                        onBlur={(e) => updateImage(index, normalizeDropboxRawUrl(e.target.value))}
                        placeholder="https://www.dropbox.com/scl/fi/...&dl=0"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => removeImage(index)}
                        disabled={images.length === 1}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {state.error && (
          <p className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {state.error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Saving...' : 'Save product'}
          </Button>
          <p className="text-sm text-muted-foreground">
            The admin route saves directly into Supabase and refreshes the public product pages.
          </p>
        </div>
      </form>
    </div>
  )
}

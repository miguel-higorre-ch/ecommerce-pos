
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_role": Database["public"]['Enums']["app_role"] | null,"after_data": Json | null,"before_data": Json | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": number,"metadata": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_role"?: Database["public"]['Enums']["app_role"] | null,"after_data"?: Json | null,"before_data"?: Json | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: never,"metadata"?: Json | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_role"?: Database["public"]['Enums']["app_role"] | null,"after_data"?: Json | null,"before_data"?: Json | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: never,"metadata"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"brands": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cash_movements": {
                  Row: {
                    "amount": number,"created_at": string,"created_by": string | null,"id": string,"movement_type": Database["public"]['Enums']["cash_movement_type"],"reason": string | null,"reference_id": string | null,"reference_type": string | null,"session_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"movement_type": Database["public"]['Enums']["cash_movement_type"],"reason"?: string | null,"reference_id"?: string | null,"reference_type"?: string | null,"session_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"movement_type"?: Database["public"]['Enums']["cash_movement_type"],"reason"?: string | null,"reference_id"?: string | null,"reference_type"?: string | null,"session_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_movements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_movements_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "cash_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"cash_registers": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cash_sessions": {
                  Row: {
                    "closed_at": string | null,"closed_by": string | null,"counted_cash": number | null,"expected_cash": number | null,"id": string,"notes": string | null,"opened_at": string,"opened_by": string,"opening_float": number,"register_id": string,"status": Database["public"]['Enums']["cash_session_status"],"variance": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"counted_cash"?: number | null,"expected_cash"?: number | null,"id"?: string,"notes"?: string | null,"opened_at"?: string,"opened_by": string,"opening_float"?: number,"register_id": string,"status"?: Database["public"]['Enums']["cash_session_status"],"variance"?: number | null
                  }
                  Update: {
                    "closed_at"?: string | null,"closed_by"?: string | null,"counted_cash"?: number | null,"expected_cash"?: number | null,"id"?: string,"notes"?: string | null,"opened_at"?: string,"opened_by"?: string,"opening_float"?: number,"register_id"?: string,"status"?: Database["public"]['Enums']["cash_session_status"],"variance"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_sessions_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_sessions_opened_by_fkey"
      columns: ["opened_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_sessions_register_id_fkey"
      columns: ["register_id"]
isOneToOne: false
      referencedRelation: "cash_registers"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"parent_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"parent_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"parent_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "address": string | null,"created_at": string,"created_by": string | null,"doc_number": string | null,"doc_type": string,"email": string | null,"id": string,"is_active": boolean,"name": string,"notes": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"created_by"?: string | null,"doc_number"?: string | null,"doc_type"?: string,"email"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"created_by"?: string | null,"doc_number"?: string | null,"doc_type"?: string,"email"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"goods_receipt_items": {
                  Row: {
                    "created_at": string,"id": string,"line_total": number,"product_id": string,"purchase_order_item_id": string,"quantity_received": number,"receipt_id": string,"unit_cost": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"line_total": number,"product_id": string,"purchase_order_item_id": string,"quantity_received": number,"receipt_id": string,"unit_cost": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"line_total"?: number,"product_id"?: string,"purchase_order_item_id"?: string,"quantity_received"?: number,"receipt_id"?: string,"unit_cost"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "goods_receipt_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipt_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "storefront_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipt_items_purchase_order_item_id_fkey"
      columns: ["purchase_order_item_id"]
isOneToOne: false
      referencedRelation: "purchase_order_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipt_items_receipt_id_fkey"
      columns: ["receipt_id"]
isOneToOne: false
      referencedRelation: "goods_receipts"
      referencedColumns: ["id"]
    }
                  ]
                },"goods_receipts": {
                  Row: {
                    "con_factura": boolean,"id": string,"idempotency_key": string,"monto_iva": number,"monto_neto": number,"monto_total": number,"notes": string | null,"purchase_order_id": string,"receipt_number": string,"received_at": string,"received_by": string,"supplier_id": string,"supplier_invoice_number": string | null,"supplier_reference": string | null,"total_cost": number
                  }
                  ComputedFields: never
                  Insert: {
                    "con_factura"?: boolean,"id"?: string,"idempotency_key": string,"monto_iva"?: number,"monto_neto"?: number,"monto_total"?: number,"notes"?: string | null,"purchase_order_id": string,"receipt_number": string,"received_at"?: string,"received_by": string,"supplier_id": string,"supplier_invoice_number"?: string | null,"supplier_reference"?: string | null,"total_cost"?: number
                  }
                  Update: {
                    "con_factura"?: boolean,"id"?: string,"idempotency_key"?: string,"monto_iva"?: number,"monto_neto"?: number,"monto_total"?: number,"notes"?: string | null,"purchase_order_id"?: string,"receipt_number"?: string,"received_at"?: string,"received_by"?: string,"supplier_id"?: string,"supplier_invoice_number"?: string | null,"supplier_reference"?: string | null,"total_cost"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "goods_receipts_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipts_received_by_fkey"
      columns: ["received_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goods_receipts_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_balances": {
                  Row: {
                    "average_cost": number,"product_id": string,"quantity_on_hand": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "average_cost"?: number,"product_id": string,"quantity_on_hand"?: number,"updated_at"?: string
                  }
                  Update: {
                    "average_cost"?: number,"product_id"?: string,"quantity_on_hand"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_balances_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_balances_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "storefront_products"
      referencedColumns: ["id"]
    }
                  ]
                },"inventory_movements": {
                  Row: {
                    "balance_after": number,"balance_before": number,"balance_cost": number | null,"created_at": string,"created_by": string | null,"id": string,"idempotency_key": string | null,"movement_type": Database["public"]['Enums']["inventory_movement_type"],"product_id": string,"quantity_delta": number,"reason": string | null,"reference_id": string | null,"reference_type": string | null,"total_cost": number | null,"unit_cost": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "balance_after": number,"balance_before": number,"balance_cost"?: number | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"idempotency_key"?: string | null,"movement_type": Database["public"]['Enums']["inventory_movement_type"],"product_id": string,"quantity_delta": number,"reason"?: string | null,"reference_id"?: string | null,"reference_type"?: string | null,"total_cost"?: number | null,"unit_cost"?: number | null
                  }
                  Update: {
                    "balance_after"?: number,"balance_before"?: number,"balance_cost"?: number | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"idempotency_key"?: string | null,"movement_type"?: Database["public"]['Enums']["inventory_movement_type"],"product_id"?: string,"quantity_delta"?: number,"reason"?: string | null,"reference_id"?: string | null,"reference_type"?: string | null,"total_cost"?: number | null,"unit_cost"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_movements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "storefront_products"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "id": string,"line_total": number,"name_snapshot": string,"order_id": string,"product_id": string,"quantity": number,"sku_snapshot": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"line_total": number,"name_snapshot": string,"order_id": string,"product_id": string,"quantity": number,"sku_snapshot": string,"unit_price": number
                  }
                  Update: {
                    "id"?: string,"line_total"?: number,"name_snapshot"?: string,"order_id"?: string,"product_id"?: string,"quantity"?: number,"sku_snapshot"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "storefront_products"
      referencedColumns: ["id"]
    }
                  ]
                },"order_payments": {
                  Row: {
                    "amount": number,"collection_method": Database["public"]['Enums']["payment_method"] | null,"created_at": string,"id": string,"order_id": string,"proof_path": string | null,"provider": string,"provider_ref": string | null,"reject_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"collection_method"?: Database["public"]['Enums']["payment_method"] | null,"created_at"?: string,"id"?: string,"order_id": string,"proof_path"?: string | null,"provider": string,"provider_ref"?: string | null,"reject_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string
                  }
                  Update: {
                    "amount"?: number,"collection_method"?: Database["public"]['Enums']["payment_method"] | null,"created_at"?: string,"id"?: string,"order_id"?: string,"proof_path"?: string | null,"provider"?: string,"provider_ref"?: string | null,"reject_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_payments_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "created_at": string,"customer_email": string | null,"customer_id": string | null,"customer_name": string,"customer_phone": string,"delivery_address": string | null,"delivery_method": string,"discount_total": number,"doc_number": string | null,"doc_type": string | null,"expires_at": string | null,"fulfillment_status": string,"id": string,"idempotency_key": string | null,"legal_name": string | null,"order_number": number,"payment_status": string,"promotion_code": string | null,"public_token": string,"sale_id": string | null,"subtotal": number,"tax_total": number,"total": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"customer_email"?: string | null,"customer_id"?: string | null,"customer_name": string,"customer_phone": string,"delivery_address"?: string | null,"delivery_method": string,"discount_total"?: number,"doc_number"?: string | null,"doc_type"?: string | null,"expires_at"?: string | null,"fulfillment_status"?: string,"id"?: string,"idempotency_key"?: string | null,"legal_name"?: string | null,"order_number"?: never,"payment_status"?: string,"promotion_code"?: string | null,"public_token"?: string,"sale_id"?: string | null,"subtotal": number,"tax_total"?: number,"total": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"customer_email"?: string | null,"customer_id"?: string | null,"customer_name"?: string,"customer_phone"?: string,"delivery_address"?: string | null,"delivery_method"?: string,"discount_total"?: number,"doc_number"?: string | null,"doc_type"?: string | null,"expires_at"?: string | null,"fulfillment_status"?: string,"id"?: string,"idempotency_key"?: string | null,"legal_name"?: string | null,"order_number"?: never,"payment_status"?: string,"promotion_code"?: string | null,"public_token"?: string,"sale_id"?: string | null,"subtotal"?: number,"tax_total"?: number,"total"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: true
      referencedRelation: "sales"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_proof_uploads": {
                  Row: {
                    "consumed_at": string | null,"created_at": string,"expires_at": string,"id": string,"order_id": string,"path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consumed_at"?: string | null,"created_at"?: string,"expires_at": string,"id"?: string,"order_id": string,"path": string
                  }
                  Update: {
                    "consumed_at"?: string | null,"created_at"?: string,"expires_at"?: string,"id"?: string,"order_id"?: string,"path"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_proof_uploads_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"product_price_history": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"id": string,"new_cost_price": number | null,"new_sale_price": number | null,"old_cost_price": number | null,"old_sale_price": number | null,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"id"?: string,"new_cost_price"?: number | null,"new_sale_price"?: number | null,"old_cost_price"?: number | null,"old_sale_price"?: number | null,"product_id": string
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"id"?: string,"new_cost_price"?: number | null,"new_sale_price"?: number | null,"old_cost_price"?: number | null,"old_sale_price"?: number | null,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_price_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_price_history_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_price_history_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "storefront_products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "barcode": string | null,"brand_id": string | null,"category_id": string | null,"cost_price": number,"created_at": string,"created_by": string | null,"description": string | null,"id": string,"image_blob_url": string | null,"is_active": boolean,"is_published": boolean,"iva_rate": number,"minimum_stock": number,"name": string,"sale_price": number,"sin_product_code": string | null,"sku": string,"unit_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "barcode"?: string | null,"brand_id"?: string | null,"category_id"?: string | null,"cost_price"?: number,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"image_blob_url"?: string | null,"is_active"?: boolean,"is_published"?: boolean,"iva_rate"?: number,"minimum_stock"?: number,"name": string,"sale_price"?: number,"sin_product_code"?: string | null,"sku": string,"unit_id": string,"updated_at"?: string
                  }
                  Update: {
                    "barcode"?: string | null,"brand_id"?: string | null,"category_id"?: string | null,"cost_price"?: number,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"image_blob_url"?: string | null,"is_active"?: boolean,"is_published"?: boolean,"iva_rate"?: number,"minimum_stock"?: number,"name"?: string,"sale_price"?: number,"sin_product_code"?: string | null,"sku"?: string,"unit_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units_of_measure"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string | null,"id": string,"is_active": boolean,"last_login": string | null,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"is_active"?: boolean,"last_login"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"is_active"?: boolean,"last_login"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"purchase_order_items": {
                  Row: {
                    "created_at": string,"id": string,"product_id": string,"purchase_order_id": string,"quantity_ordered": number,"quantity_received": number,"unit_cost": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"product_id": string,"purchase_order_id": string,"quantity_ordered": number,"quantity_received"?: number,"unit_cost": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"product_id"?: string,"purchase_order_id"?: string,"quantity_ordered"?: number,"quantity_received"?: number,"unit_cost"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "storefront_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
      columns: ["purchase_order_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_orders": {
                  Row: {
                    "cancel_reason": string | null,"cancelled_at": string | null,"cancelled_by": string | null,"con_factura": boolean,"created_at": string,"created_by": string,"id": string,"notes": string | null,"order_number": string,"status": Database["public"]['Enums']["po_status"],"submitted_at": string | null,"supplier_id": string,"supplier_reference": string | null,"total": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"con_factura"?: boolean,"created_at"?: string,"created_by": string,"id"?: string,"notes"?: string | null,"order_number": string,"status"?: Database["public"]['Enums']["po_status"],"submitted_at"?: string | null,"supplier_id": string,"supplier_reference"?: string | null,"total"?: number,"updated_at"?: string
                  }
                  Update: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by"?: string | null,"con_factura"?: boolean,"created_at"?: string,"created_by"?: string,"id"?: string,"notes"?: string | null,"order_number"?: string,"status"?: Database["public"]['Enums']["po_status"],"submitted_at"?: string | null,"supplier_id"?: string,"supplier_reference"?: string | null,"total"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_orders_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_orders_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_orders_supplier_id_fkey"
      columns: ["supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["id"]
    }
                  ]
                },"sale_items": {
                  Row: {
                    "cost_snapshot": number,"created_at": string,"id": string,"iva_rate": number,"line_total": number,"monto_iva": number,"monto_neto": number,"name_snapshot": string,"product_id": string,"quantity": number,"sale_id": string,"sin_product_code": string | null,"sku_snapshot": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_snapshot"?: number,"created_at"?: string,"id"?: string,"iva_rate"?: number,"line_total": number,"monto_iva"?: number,"monto_neto"?: number,"name_snapshot": string,"product_id": string,"quantity": number,"sale_id": string,"sin_product_code"?: string | null,"sku_snapshot": string,"unit_price": number
                  }
                  Update: {
                    "cost_snapshot"?: number,"created_at"?: string,"id"?: string,"iva_rate"?: number,"line_total"?: number,"monto_iva"?: number,"monto_neto"?: number,"name_snapshot"?: string,"product_id"?: string,"quantity"?: number,"sale_id"?: string,"sin_product_code"?: string | null,"sku_snapshot"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "sale_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "storefront_products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_items_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id"]
    }
                  ]
                },"sale_payments": {
                  Row: {
                    "amount": number,"created_at": string,"id": string,"method": Database["public"]['Enums']["payment_method"],"reference": string | null,"sale_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"id"?: string,"method": Database["public"]['Enums']["payment_method"],"reference"?: string | null,"sale_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"reference"?: string | null,"sale_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sale_payments_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id"]
    }
                  ]
                },"sales": {
                  Row: {
                    "billing_mode": Database["public"]['Enums']["billing_mode"],"cash_session_id": string | null,"cashier_id": string,"change_total": number,"channel": Database["public"]['Enums']["sale_channel"],"con_factura": boolean,"created_at": string,"customer_doc_number": string | null,"customer_doc_type": string | null,"customer_id": string | null,"customer_name": string | null,"discount_total": number,"id": string,"idempotency_key": string,"monto_iva": number,"monto_neto": number,"monto_total": number,"notes": string | null,"paid_total": number,"receipt_number": string,"status": Database["public"]['Enums']["sale_status"],"subtotal": number,"tipo_comprobante": Database["public"]['Enums']["comprobante_type"],"total": number,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_mode"?: Database["public"]['Enums']["billing_mode"],"cash_session_id"?: string | null,"cashier_id": string,"change_total"?: number,"channel"?: Database["public"]['Enums']["sale_channel"],"con_factura"?: boolean,"created_at"?: string,"customer_doc_number"?: string | null,"customer_doc_type"?: string | null,"customer_id"?: string | null,"customer_name"?: string | null,"discount_total"?: number,"id"?: string,"idempotency_key": string,"monto_iva"?: number,"monto_neto"?: number,"monto_total"?: number,"notes"?: string | null,"paid_total"?: number,"receipt_number": string,"status"?: Database["public"]['Enums']["sale_status"],"subtotal"?: number,"tipo_comprobante"?: Database["public"]['Enums']["comprobante_type"],"total"?: number,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "billing_mode"?: Database["public"]['Enums']["billing_mode"],"cash_session_id"?: string | null,"cashier_id"?: string,"change_total"?: number,"channel"?: Database["public"]['Enums']["sale_channel"],"con_factura"?: boolean,"created_at"?: string,"customer_doc_number"?: string | null,"customer_doc_type"?: string | null,"customer_id"?: string | null,"customer_name"?: string | null,"discount_total"?: number,"id"?: string,"idempotency_key"?: string,"monto_iva"?: number,"monto_neto"?: number,"monto_total"?: number,"notes"?: string | null,"paid_total"?: number,"receipt_number"?: string,"status"?: Database["public"]['Enums']["sale_status"],"subtotal"?: number,"tipo_comprobante"?: Database["public"]['Enums']["comprobante_type"],"total"?: number,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sales_cash_session_id_fkey"
      columns: ["cash_session_id"]
isOneToOne: false
      referencedRelation: "cash_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_cashier_id_fkey"
      columns: ["cashier_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"siat_catalog_mappings": {
                  Row: {
                    "created_at": string,"description": string | null,"entity_id": string | null,"entity_type": string,"id": string,"internal_code": string,"is_active": boolean,"sin_code": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"entity_id"?: string | null,"entity_type": string,"id"?: string,"internal_code": string,"is_active"?: boolean,"sin_code": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"internal_code"?: string,"is_active"?: boolean,"sin_code"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"siat_contingency_events": {
                  Row: {
                    "created_at": string,"created_by": string | null,"description": string | null,"ended_at": string | null,"event_code": string,"id": string,"started_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"ended_at"?: string | null,"event_code": string,"id"?: string,"started_at"?: string,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"ended_at"?: string | null,"event_code"?: string,"id"?: string,"started_at"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "siat_contingency_events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"siat_cufd": {
                  Row: {
                    "code": string,"created_at": string,"environment": Database["public"]['Enums']["siat_environment"],"id": string,"issued_count": number,"max_invoices": number | null,"modality": string,"pos_code": number,"raw_response": Json | null,"status": string,"valid_from": string,"valid_to": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"environment"?: Database["public"]['Enums']["siat_environment"],"id"?: string,"issued_count"?: number,"max_invoices"?: number | null,"modality": string,"pos_code": number,"raw_response"?: Json | null,"status"?: string,"valid_from": string,"valid_to": string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"environment"?: Database["public"]['Enums']["siat_environment"],"id"?: string,"issued_count"?: number,"max_invoices"?: number | null,"modality"?: string,"pos_code"?: number,"raw_response"?: Json | null,"status"?: string,"valid_from"?: string,"valid_to"?: string
                  }
                  Relationships: [
                    
                  ]
                },"siat_daily_reports": {
                  Row: {
                    "amounts_by_payment_method": NonNullable<Json>,"contingency_summary": Json | null,"created_at": string,"cufd_id": string | null,"environment": Database["public"]['Enums']["siat_environment"],"id": string,"invoices_issued": number,"invoices_not_issued": number,"report_date": string,"siat_response": Json | null,"submitted_at": string | null,"total_amount": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amounts_by_payment_method"?: NonNullable<Json>,"contingency_summary"?: Json | null,"created_at"?: string,"cufd_id"?: string | null,"environment"?: Database["public"]['Enums']["siat_environment"],"id"?: string,"invoices_issued"?: number,"invoices_not_issued"?: number,"report_date": string,"siat_response"?: Json | null,"submitted_at"?: string | null,"total_amount"?: number
                  }
                  Update: {
                    "amounts_by_payment_method"?: NonNullable<Json>,"contingency_summary"?: Json | null,"created_at"?: string,"cufd_id"?: string | null,"environment"?: Database["public"]['Enums']["siat_environment"],"id"?: string,"invoices_issued"?: number,"invoices_not_issued"?: number,"report_date"?: string,"siat_response"?: Json | null,"submitted_at"?: string | null,"total_amount"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "siat_daily_reports_cufd_id_fkey"
      columns: ["cufd_id"]
isOneToOne: false
      referencedRelation: "siat_cufd"
      referencedColumns: ["id"]
    }
                  ]
                },"siat_invoices": {
                  Row: {
                    "created_at": string,"cuf": string,"cufd_id": string | null,"customer_doc_number": string | null,"customer_doc_type": string | null,"customer_name": string | null,"environment": Database["public"]['Enums']["siat_environment"],"id": string,"invoice_number": number,"invoice_number_text": string,"issued_at": string,"monto_iva": number,"monto_neto": number,"monto_total": number,"qr_data": string | null,"sale_id": string,"siat_response": Json | null,"status": string,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null,"xml_payload": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"cuf": string,"cufd_id"?: string | null,"customer_doc_number"?: string | null,"customer_doc_type"?: string | null,"customer_name"?: string | null,"environment"?: Database["public"]['Enums']["siat_environment"],"id"?: string,"invoice_number": number,"invoice_number_text": string,"issued_at"?: string,"monto_iva": number,"monto_neto": number,"monto_total": number,"qr_data"?: string | null,"sale_id": string,"siat_response"?: Json | null,"status"?: string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null,"xml_payload"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"cuf"?: string,"cufd_id"?: string | null,"customer_doc_number"?: string | null,"customer_doc_type"?: string | null,"customer_name"?: string | null,"environment"?: Database["public"]['Enums']["siat_environment"],"id"?: string,"invoice_number"?: number,"invoice_number_text"?: string,"issued_at"?: string,"monto_iva"?: number,"monto_neto"?: number,"monto_total"?: number,"qr_data"?: string | null,"sale_id"?: string,"siat_response"?: Json | null,"status"?: string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null,"xml_payload"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "siat_invoices_cufd_id_fkey"
      columns: ["cufd_id"]
isOneToOne: false
      referencedRelation: "siat_cufd"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "siat_invoices_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: true
      referencedRelation: "sales"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "siat_invoices_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"siat_settings": {
                  Row: {
                    "branch_code": number,"business_name": string | null,"certificate_ref": string | null,"created_at": string,"economic_activity_code": string | null,"environment": Database["public"]['Enums']["siat_environment"],"id": boolean,"legend": string | null,"modality": string,"nit": string | null,"pos_code": number,"resolution_number": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_code"?: number,"business_name"?: string | null,"certificate_ref"?: string | null,"created_at"?: string,"economic_activity_code"?: string | null,"environment"?: Database["public"]['Enums']["siat_environment"],"id"?: boolean,"legend"?: string | null,"modality"?: string,"nit"?: string | null,"pos_code"?: number,"resolution_number"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "branch_code"?: number,"business_name"?: string | null,"certificate_ref"?: string | null,"created_at"?: string,"economic_activity_code"?: string | null,"environment"?: Database["public"]['Enums']["siat_environment"],"id"?: boolean,"legend"?: string | null,"modality"?: string,"nit"?: string | null,"pos_code"?: number,"resolution_number"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "siat_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_count_items": {
                  Row: {
                    "count_id": string,"counted_quantity": number | null,"created_at": string,"id": string,"product_id": string,"system_quantity": number
                  }
                  ComputedFields: never
                  Insert: {
                    "count_id": string,"counted_quantity"?: number | null,"created_at"?: string,"id"?: string,"product_id": string,"system_quantity"?: number
                  }
                  Update: {
                    "count_id"?: string,"counted_quantity"?: number | null,"created_at"?: string,"id"?: string,"product_id"?: string,"system_quantity"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_count_items_count_id_fkey"
      columns: ["count_id"]
isOneToOne: false
      referencedRelation: "stock_counts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_count_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_count_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "storefront_products"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_counts": {
                  Row: {
                    "confirmed_at": string | null,"confirmed_by": string | null,"created_at": string,"created_by": string | null,"id": string,"notes": string | null,"status": Database["public"]['Enums']["stock_count_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"status"?: Database["public"]['Enums']["stock_count_status"]
                  }
                  Update: {
                    "confirmed_at"?: string | null,"confirmed_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"status"?: Database["public"]['Enums']["stock_count_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_counts_confirmed_by_fkey"
      columns: ["confirmed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_counts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_reservations": {
                  Row: {
                    "created_at": string,"id": string,"order_id": string,"product_id": string,"quantity": number,"released_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"order_id": string,"product_id": string,"quantity": number,"released_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"order_id"?: string,"product_id"?: string,"quantity"?: number,"released_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_reservations_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_reservations_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_reservations_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "storefront_products"
      referencedColumns: ["id"]
    }
                  ]
                },"store_settings": {
                  Row: {
                    "address": string | null,"allow_negative_stock": boolean,"billing_mode": Database["public"]['Enums']["billing_mode"],"created_at": string,"currency": string,"email": string | null,"id": boolean,"iva_rate": number,"legal_name": string | null,"manager_discount_limit": number,"metodo_valuacion_inventario": string,"phone": string | null,"receipt_footer": string | null,"siat_environment": Database["public"]['Enums']["siat_environment"],"store_name": string,"storefront_url": string | null,"tax_id": string | null,"timezone": string,"tipo_comprobante_default": Database["public"]['Enums']["comprobante_type"],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"allow_negative_stock"?: boolean,"billing_mode"?: Database["public"]['Enums']["billing_mode"],"created_at"?: string,"currency"?: string,"email"?: string | null,"id"?: boolean,"iva_rate"?: number,"legal_name"?: string | null,"manager_discount_limit"?: number,"metodo_valuacion_inventario"?: string,"phone"?: string | null,"receipt_footer"?: string | null,"siat_environment"?: Database["public"]['Enums']["siat_environment"],"store_name"?: string,"storefront_url"?: string | null,"tax_id"?: string | null,"timezone"?: string,"tipo_comprobante_default"?: Database["public"]['Enums']["comprobante_type"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"allow_negative_stock"?: boolean,"billing_mode"?: Database["public"]['Enums']["billing_mode"],"created_at"?: string,"currency"?: string,"email"?: string | null,"id"?: boolean,"iva_rate"?: number,"legal_name"?: string | null,"manager_discount_limit"?: number,"metodo_valuacion_inventario"?: string,"phone"?: string | null,"receipt_footer"?: string | null,"siat_environment"?: Database["public"]['Enums']["siat_environment"],"store_name"?: string,"storefront_url"?: string | null,"tax_id"?: string | null,"timezone"?: string,"tipo_comprobante_default"?: Database["public"]['Enums']["comprobante_type"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "store_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"storefront_settings": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"suppliers": {
                  Row: {
                    "address": string | null,"contact_name": string | null,"created_at": string,"email": string | null,"id": string,"is_active": boolean,"name": string,"notes": string | null,"phone": string | null,"tax_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"contact_name"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"notes"?: string | null,"phone"?: string | null,"tax_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"contact_name"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"notes"?: string | null,"phone"?: string | null,"tax_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"units_of_measure": {
                  Row: {
                    "abbreviation": string,"allows_fraction": boolean,"created_at": string,"id": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "abbreviation": string,"allows_fraction"?: boolean,"created_at"?: string,"id"?: string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "abbreviation"?: string,"allows_fraction"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "storefront_checkout_settings": {
                  Row: {
                    "payment_methods_enabled": Json | null,"pickup_address": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"storefront_products": {
                  Row: {
                    "allows_fraction": boolean,"available_qty": number | null,"brand_name": string | null,"category_name": string | null,"description": string | null,"id": string,"image_blob_url": string | null,"name": string,"sale_price": number,"sku": string,"unit_abbreviation": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "adjust_inventory_stock":
{ Args: { "p_new_quantity": number,"p_product_id": string,"p_reason": string }; Returns: {
              "balance_after": number,
"balance_before": number,
"balance_cost": number | null,
"created_at": string,
"created_by": string | null,
"id": string,
"idempotency_key": string | null,
"movement_type": Database["public"]['Enums']["inventory_movement_type"],
"product_id": string,
"quantity_delta": number,
"reason": string | null,
"reference_id": string | null,
"reference_type": string | null,
"total_cost": number | null,
"unit_cost": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "inventory_movements"
        isOneToOne: true
        isSetofReturn: false
      } },
"cancel_order":
{ Args: { "p_order_id": string,"p_reason": string }; Returns: undefined
                           },
"cancel_purchase_order":
{ Args: { "p_order_id": string,"p_reason": string }; Returns: {
              "cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"con_factura": boolean,
"created_at": string,
"created_by": string,
"id": string,
"notes": string | null,
"order_number": string,
"status": Database["public"]['Enums']["po_status"],
"submitted_at": string | null,
"supplier_id": string,
"supplier_reference": string | null,
"total": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "purchase_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"close_cash_session":
{ Args: { "p_counted_cash": number,"p_notes"?: string,"p_session_id": string }; Returns: {
              "closed_at": string | null,
"closed_by": string | null,
"counted_cash": number | null,
"expected_cash": number | null,
"id": string,
"notes": string | null,
"opened_at": string,
"opened_by": string,
"opening_float": number,
"register_id": string,
"status": Database["public"]['Enums']["cash_session_status"],
"variance": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "cash_sessions"
        isOneToOne: true
        isSetofReturn: false
      } },
"confirm_stock_count":
{ Args: { "p_count_id": string }; Returns: {
              "confirmed_at": string | null,
"confirmed_by": string | null,
"created_at": string,
"created_by": string | null,
"id": string,
"notes": string | null,
"status": Database["public"]['Enums']["stock_count_status"]
            }
                          SetofOptions: {
        from: "*"
        to: "stock_counts"
        isOneToOne: true
        isSetofReturn: false
      } },
"consume_order_rate_limit":
{ Args: { "p_bucket": string,"p_limit": number,"p_window_seconds": number }; Returns: Json
                           },
"convert_order_to_sale":
{ Args: { "p_order_id": string }; Returns: string
                           },
"create_order":
{ Args: { "p_idempotency_key": string,"p_payload": Json }; Returns: Json
                           },
"create_proof_upload":
{ Args: { "p_public_token": string }; Returns: Json
                           },
"create_purchase_order":
{ Args: { "p_items": Json,"p_notes": string,"p_supplier_id": string,"p_supplier_reference": string }; Returns: string
                           },
"create_stock_count":
{ Args: { "p_notes"?: string }; Returns: string
                           },
"current_user_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["app_role"]
                           },
"expire_orders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"get_order":
{ Args: { "p_public_token": string }; Returns: Json
                           },
"mark_paid_at_store":
{ Args: { "p_order_id": string }; Returns: string
                           } |
{ Args: { "p_order_id": string,"p_payment_method": Database["public"]['Enums']["payment_method"] }; Returns: string
                           },
"open_cash_session":
{ Args: { "p_notes"?: string,"p_opening_float": number }; Returns: {
              "closed_at": string | null,
"closed_by": string | null,
"counted_cash": number | null,
"expected_cash": number | null,
"id": string,
"notes": string | null,
"opened_at": string,
"opened_by": string,
"opening_float": number,
"register_id": string,
"status": Database["public"]['Enums']["cash_session_status"],
"variance": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "cash_sessions"
        isOneToOne: true
        isSetofReturn: false
      } },
"post_sale":
{ Args: { "p_customer_id"?: string,"p_discount_total"?: number,"p_idempotency_key": string,"p_items": Json,"p_notes"?: string,"p_payments": Json }; Returns: string
                           },
"receive_purchase_order":
{ Args: { "p_idempotency_key": string,"p_items": Json,"p_notes"?: string,"p_order_id": string,"p_supplier_reference"?: string }; Returns: string
                           },
"record_cash_movement":
{ Args: { "p_amount": number,"p_movement_type": string,"p_reason": string,"p_session_id": string }; Returns: {
              "amount": number,
"created_at": string,
"created_by": string | null,
"id": string,
"movement_type": Database["public"]['Enums']["cash_movement_type"],
"reason": string | null,
"reference_id": string | null,
"reference_type": string | null,
"session_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "cash_movements"
        isOneToOne: true
        isSetofReturn: false
      } },
"record_opening_stock":
{ Args: { "p_product_id": string,"p_quantity": number,"p_reason"?: string,"p_unit_cost"?: number }; Returns: {
              "balance_after": number,
"balance_before": number,
"balance_cost": number | null,
"created_at": string,
"created_by": string | null,
"id": string,
"idempotency_key": string | null,
"movement_type": Database["public"]['Enums']["inventory_movement_type"],
"product_id": string,
"quantity_delta": number,
"reason": string | null,
"reference_id": string | null,
"reference_type": string | null,
"total_cost": number | null,
"unit_cost": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "inventory_movements"
        isOneToOne: true
        isSetofReturn: false
      } },
"review_payment":
{ Args: { "p_approve": boolean,"p_order_id": string,"p_reason"?: string }; Returns: string
                           },
"save_stock_count_items":
{ Args: { "p_count_id": string,"p_items": Json }; Returns: undefined
                           },
"submit_payment_proof":
{ Args: { "p_path": string,"p_public_token": string }; Returns: Json
                           },
"submit_purchase_order":
{ Args: { "p_order_id": string }; Returns: {
              "cancel_reason": string | null,
"cancelled_at": string | null,
"cancelled_by": string | null,
"con_factura": boolean,
"created_at": string,
"created_by": string,
"id": string,
"notes": string | null,
"order_number": string,
"status": Database["public"]['Enums']["po_status"],
"submitted_at": string | null,
"supplier_id": string,
"supplier_reference": string | null,
"total": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "purchase_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_fulfillment":
{ Args: { "p_new_status": string,"p_order_id": string }; Returns: undefined
                           },
"update_purchase_order":
{ Args: { "p_items": Json,"p_notes": string,"p_order_id": string,"p_supplier_id": string,"p_supplier_reference": string }; Returns: string
                           },
"write_audit_log":
{ Args: { "p_action": string,"p_after_data"?: Json,"p_before_data"?: Json,"p_entity_id": string,"p_entity_type": string,"p_metadata"?: Json }; Returns: undefined
                           }
          }
          Enums: {
            "app_role": "ADMIN"|"MANAGER"|"CASHIER"|"INVENTORY_CLERK","billing_mode": "INTERNAL_ONLY"|"SIAT","cash_movement_type": "IN"|"OUT"|"SALE"|"REFUND","cash_session_status": "OPEN"|"CLOSED","comprobante_type": "NOTA_VENTA_INTERNA"|"FACTURA_SIAT","inventory_movement_type": "OPENING"|"PURCHASE"|"SALE"|"RETURN"|"ADJUSTMENT"|"DAMAGE"|"REVERSAL","payment_method": "CASH"|"CARD"|"QR"|"TRANSFER","po_status": "DRAFT"|"SUBMITTED"|"PARTIAL"|"RECEIVED"|"CANCELLED","sale_channel": "POS"|"ONLINE","sale_status": "COMPLETED"|"VOIDED","siat_environment": "TEST"|"PRODUCTION","stock_count_status": "DRAFT"|"CONFIRMED"|"CANCELLED"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_role": ["ADMIN", "MANAGER", "CASHIER", "INVENTORY_CLERK"],"billing_mode": ["INTERNAL_ONLY", "SIAT"],"cash_movement_type": ["IN", "OUT", "SALE", "REFUND"],"cash_session_status": ["OPEN", "CLOSED"],"comprobante_type": ["NOTA_VENTA_INTERNA", "FACTURA_SIAT"],"inventory_movement_type": ["OPENING", "PURCHASE", "SALE", "RETURN", "ADJUSTMENT", "DAMAGE", "REVERSAL"],"payment_method": ["CASH", "CARD", "QR", "TRANSFER"],"po_status": ["DRAFT", "SUBMITTED", "PARTIAL", "RECEIVED", "CANCELLED"],"sale_channel": ["POS", "ONLINE"],"sale_status": ["COMPLETED", "VOIDED"],"siat_environment": ["TEST", "PRODUCTION"],"stock_count_status": ["DRAFT", "CONFIRMED", "CANCELLED"]
          }
        }
} as const

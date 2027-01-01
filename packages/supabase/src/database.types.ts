export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type LanguageCode = 'te' | 'en' | 'hi' | 'ta' | 'kn' | 'ml' | 'or' | 'bn';
type UserRole = 'customer' | 'staff' | 'owner';
type MembershipStatus = 'invited' | 'active' | 'suspended';
type ProductBaseUnit = 'gram' | 'piece';
type ShopPermission =
  | 'manage_catalog'
  | 'view_inventory'
  | 'manage_inventory'
  | 'view_orders'
  | 'manage_orders'
  | 'view_customers'
  | 'manage_customers'
  | 'view_payments'
  | 'manage_payments'
  | 'view_finances'
  | 'manage_finances';
type StockMovementDirection = 'in' | 'out';
type StockMovementReason =
  | 'purchase'
  | 'order_reservation'
  | 'order_release'
  | 'sale'
  | 'adjustment'
  | 'waste'
  | 'damage'
  | 'correction'
  | 'return';
type OrderStatus =
  'requested' | 'accepted' | 'preparing' | 'ready' | 'collected' | 'rejected' | 'cancelled';
type PaymentMethod = 'cash' | 'upi' | 'other';
type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded' | 'partially_refunded';
type PaymentAdjustmentType = 'refund' | 'correction';
type PaymentAdjustmentDirection = 'debit' | 'credit';
type ExpenseCategory = 'rent' | 'utilities' | 'transport' | 'supplies' | 'wages' | 'other';

export type Database = {
  public: {
    Tables: {
      conversations: Table<
        {
          id: string;
          shop_id: string;
          customer_id: string;
          order_id: string | null;
          assigned_staff_id: string | null;
          status: 'open' | 'reported' | 'closed';
          subject: string | null;
          idempotency_key: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          customer_id: string;
          order_id?: string | null;
          assigned_staff_id?: string | null;
          status?: 'open' | 'reported' | 'closed';
          subject?: string | null;
          idempotency_key: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          assigned_staff_id?: string | null;
          status?: 'open' | 'reported' | 'closed';
          subject?: string | null;
          updated_at?: string;
        }
      >;
      conversation_participants: Table<
        {
          id: string;
          conversation_id: string;
          shop_id: string;
          user_id: string;
          participant_role: 'customer' | 'staff' | 'owner';
          language: LanguageCode;
          joined_at: string;
          left_at: string | null;
          last_read_at: string | null;
        },
        {
          id?: string;
          conversation_id: string;
          shop_id: string;
          user_id: string;
          participant_role: 'customer' | 'staff' | 'owner';
          language: LanguageCode;
          joined_at?: string;
          left_at?: string | null;
          last_read_at?: string | null;
        },
        {
          left_at?: string | null;
          last_read_at?: string | null;
        }
      >;
      chat_messages: Table<
        {
          id: string;
          conversation_id: string;
          shop_id: string;
          sender_id: string;
          message_type: 'text';
          original_language: LanguageCode;
          original_text: string;
          idempotency_key: string;
          created_at: string;
          edited_at: string | null;
          deleted_at: string | null;
        },
        Record<string, never>,
        Record<string, never>
      >;
      message_translations: Table<
        {
          id: string;
          conversation_id: string;
          shop_id: string;
          message_id: string;
          source_language: LanguageCode;
          target_language: LanguageCode;
          status: 'pending' | 'processing' | 'completed' | 'failed';
          provider: string | null;
          model: string | null;
          translated_text: string | null;
          created_at: string;
          completed_at: string | null;
          content_hash: string | null;
          error_code: string | null;
          error_message: string | null;
          attempt_count: number;
          next_attempt_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      voice_messages: Table<
        {
          id: string;
          shop_id: string;
          conversation_id: string;
          sender_id: string;
          message_id: string | null;
          original_language: LanguageCode;
          original_audio_path: string;
          mime_type: string;
          size_bytes: number;
          duration_ms: number;
          status: 'uploading' | 'processing' | 'ready' | 'failed' | 'deleted';
          original_transcript: string | null;
          error_code: string | null;
          error_message: string | null;
          retention_expires_at: string;
          deleted_at: string | null;
          idempotency_key: string;
          created_at: string;
          updated_at: string;
          next_attempt_at: string;
          attempt_count: number;
        },
        Record<string, never>,
        Record<string, never>
      >;
      voice_transcripts: Table<
        {
          id: string;
          voice_message_id: string;
          conversation_id: string;
          shop_id: string;
          target_language: LanguageCode;
          status: 'pending' | 'processing' | 'ready' | 'failed';
          translated_text: string | null;
          translated_audio_path: string | null;
          provider: string | null;
          model: string | null;
          error_code: string | null;
          error_message: string | null;
          created_at: string;
          updated_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      in_app_notifications: Table<
        {
          id: string;
          shop_id: string;
          recipient_user_id: string;
          event_type: string;
          entity_table: string;
          entity_id: string;
          payload: Json;
          read_at: string | null;
          idempotency_key: string;
          created_at: string;
        },
        {
          id?: string;
          shop_id: string;
          recipient_user_id: string;
          event_type: string;
          entity_table: string;
          entity_id: string;
          payload: Json;
          read_at?: string | null;
          idempotency_key: string;
          created_at?: string;
        },
        {
          read_at?: string | null;
        }
      >;
      call_sessions: Table<
        {
          id: string;
          shop_id: string;
          conversation_id: string;
          caller_id: string;
          callee_id: string;
          kind: 'audio' | 'video';
          status: 'created' | 'ringing' | 'accepted' | 'rejected' | 'missed' | 'ended' | 'cancelled';
          outcome: 'accepted' | 'rejected' | 'missed' | 'ended' | 'cancelled' | null;
          started_at: string | null;
          ended_at: string | null;
          duration_seconds: number | null;
          recording_enabled: boolean;
          idempotency_key: string;
          created_at: string;
          updated_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      translated_call_sessions: Table<
        {
          id: string;
          call_id: string;
          conversation_id: string;
          shop_id: string;
          status: 'disabled' | 'starting' | 'active' | 'delayed' | 'unavailable' | 'ended';
          provider: string | null;
          created_at: string;
          updated_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      translated_call_participants: Table<
        {
          id: string;
          translated_call_id: string;
          call_id: string;
          user_id: string;
          spoken_language: 'te-IN' | 'en-US' | 'hi-IN';
          listening_language: 'te-IN' | 'en-US' | 'hi-IN';
          audio_mode: 'original' | 'translated';
          captions_enabled: boolean;
          updated_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      shop_settings: Table<
        {
          id: string;
          shop_id: string;
          store_name: string;
          store_city: string;
          default_language: LanguageCode;
          supported_languages: LanguageCode[];
          currency: 'INR';
          timezone: string;
          pickup_open_time: string | null;
          pickup_close_time: string | null;
          pickup_days: number[] | null;
          pickup_window_minutes: number | null;
          minimum_advance_notice_minutes: number | null;
          support_phone: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          store_name: string;
          store_city?: string;
          default_language?: LanguageCode;
          supported_languages?: LanguageCode[];
          currency?: 'INR';
          timezone?: string;
          pickup_open_time?: string | null;
          pickup_close_time?: string | null;
          pickup_days?: number[] | null;
          pickup_window_minutes?: number | null;
          minimum_advance_notice_minutes?: number | null;
          support_phone?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          store_name?: string;
          store_city?: string;
          default_language?: LanguageCode;
          supported_languages?: LanguageCode[];
          currency?: 'INR';
          timezone?: string;
          pickup_open_time?: string | null;
          pickup_close_time?: string | null;
          pickup_days?: number[] | null;
          pickup_window_minutes?: number | null;
          minimum_advance_notice_minutes?: number | null;
          support_phone?: string | null;
          updated_at?: string;
        }
      >;
      shop_owner_applications: Table<
        {
          id: string;
          user_id: string;
          store_name: string;
          store_city: string;
          support_phone: string | null;
          status: 'pending' | 'approved' | 'rejected';
          shop_id: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      user_profiles: Table<
        {
          id: string;
          full_name: string;
          phone_number: string;
          email: string | null;
          preferred_language: LanguageCode;
          fallback_languages: LanguageCode[];
          voice_guidance_enabled: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          full_name: string;
          phone_number: string;
          email?: string | null;
          preferred_language?: LanguageCode;
          fallback_languages?: LanguageCode[];
          voice_guidance_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          full_name?: string;
          phone_number?: string;
          email?: string | null;
          preferred_language?: LanguageCode;
          fallback_languages?: LanguageCode[];
          voice_guidance_enabled?: boolean;
          updated_at?: string;
        }
      >;
      shop_memberships: Table<
        {
          id: string;
          shop_id: string;
          user_id: string;
          role: UserRole;
          membership_status: MembershipStatus;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          user_id: string;
          role: UserRole;
          membership_status?: MembershipStatus;
          created_at?: string;
          updated_at?: string;
        },
        {
          membership_status?: MembershipStatus;
          updated_at?: string;
        }
      >;
      product_categories: Table<
        {
          id: string;
          shop_id: string;
          name: string;
          description: string | null;
          localized_content: Json;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          name: string;
          description?: string | null;
          localized_content?: Json;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          name?: string;
          description?: string | null;
          localized_content?: Json;
          is_active?: boolean;
          updated_at?: string;
        }
      >;
      products: Table<
        {
          id: string;
          shop_id: string;
          category_id: string | null;
          name: string;
          description: string | null;
          localized_content: Json;
          image_url: string | null;
          min_order_quantity_base: number;
          max_order_quantity_base: number | null;
          low_stock_threshold_base: number;
          base_unit: ProductBaseUnit;
          is_available: boolean;
          stock_tracked: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          category_id?: string | null;
          name: string;
          description?: string | null;
          localized_content?: Json;
          image_url?: string | null;
          min_order_quantity_base?: number;
          max_order_quantity_base?: number | null;
          low_stock_threshold_base?: number;
          base_unit: ProductBaseUnit;
          is_available?: boolean;
          stock_tracked?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          category_id?: string | null;
          name?: string;
          description?: string | null;
          localized_content?: Json;
          image_url?: string | null;
          min_order_quantity_base?: number;
          max_order_quantity_base?: number | null;
          low_stock_threshold_base?: number;
          is_available?: boolean;
          stock_tracked?: boolean;
          updated_at?: string;
        }
      >;
      product_selling_units: Table<
        {
          id: string;
          shop_id: string;
          product_id: string;
          code: string;
          name: string;
          localized_names: Json;
          base_quantity_per_unit: number;
          price_paise: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          product_id: string;
          code: string;
          name: string;
          localized_names?: Json;
          base_quantity_per_unit: number;
          price_paise: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          name?: string;
          localized_names?: Json;
          base_quantity_per_unit?: number;
          price_paise?: number;
          is_active?: boolean;
          updated_at?: string;
        }
      >;
      inventory_balances: Table<
        {
          id: string;
          shop_id: string;
          product_id: string;
          on_hand_quantity: number;
          reserved_quantity: number;
          available_to_sell: number;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          product_id: string;
          on_hand_quantity?: number;
          reserved_quantity?: number;
          updated_at?: string;
        },
        {
          on_hand_quantity?: number;
          reserved_quantity?: number;
          updated_at?: string;
        }
      >;
      customers: Table<
        {
          id: string;
          shop_id: string;
          user_id: string | null;
          full_name: string;
          phone_number: string;
          email: string | null;
          preferred_language: LanguageCode;
          phone_verified_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          user_id?: string | null;
          full_name: string;
          phone_number: string;
          email?: string | null;
          preferred_language?: LanguageCode;
          phone_verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          user_id?: string | null;
          full_name?: string;
          phone_number?: string;
          email?: string | null;
          preferred_language?: LanguageCode;
          phone_verified_at?: string | null;
          updated_at?: string;
        }
      >;
      customer_addresses: Table<
        {
          id: string;
          shop_id: string;
          customer_id: string;
          label: string | null;
          address_line_1: string;
          address_line_2: string | null;
          locality: string;
          city: string;
          state: string;
          postal_code: string | null;
          delivery_notes: string | null;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          customer_id: string;
          label?: string | null;
          address_line_1: string;
          address_line_2?: string | null;
          locality: string;
          city: string;
          state: string;
          postal_code?: string | null;
          delivery_notes?: string | null;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        },
        {
          label?: string | null;
          address_line_1?: string;
          address_line_2?: string | null;
          locality?: string;
          city?: string;
          state?: string;
          postal_code?: string | null;
          delivery_notes?: string | null;
          is_default?: boolean;
          updated_at?: string;
        }
      >;
      customer_internal_notes: Table<
        {
          id: string;
          shop_id: string;
          customer_id: string;
          author_id: string;
          author_name: string;
          note: string;
          created_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      stock_purchases: Table<
        {
          id: string;
          shop_id: string;
          supplier_name: string | null;
          invoice_reference: string | null;
          note: string | null;
          status: 'draft' | 'received' | 'cancelled';
          total_paise: number;
          purchased_at: string;
          received_at: string | null;
          receive_idempotency_key: string | null;
          created_by: string | null;
          idempotency_key: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          supplier_name?: string | null;
          invoice_reference?: string | null;
          note?: string | null;
          status?: 'draft' | 'received' | 'cancelled';
          total_paise?: number;
          purchased_at: string;
          received_at?: string | null;
          receive_idempotency_key?: string | null;
          created_by?: string | null;
          idempotency_key: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          supplier_name?: string | null;
          invoice_reference?: string | null;
          note?: string | null;
          status?: 'draft' | 'received' | 'cancelled';
          total_paise?: number;
          purchased_at?: string;
          received_at?: string | null;
          receive_idempotency_key?: string | null;
          updated_at?: string;
        }
      >;
      stock_purchase_items: Table<
        {
          id: string;
          shop_id: string;
          purchase_id: string;
          product_id: string;
          base_unit: ProductBaseUnit;
          quantity_base_units: number;
          entry_unit_id: string | null;
          entry_unit_quantity: number | null;
          unit_cost_paise: number;
          line_total_paise: number;
          created_at: string;
        },
        {
          id?: string;
          shop_id: string;
          purchase_id: string;
          product_id: string;
          base_unit: ProductBaseUnit;
          quantity_base_units: number;
          entry_unit_id?: string | null;
          entry_unit_quantity?: number | null;
          unit_cost_paise: number;
          line_total_paise: number;
          created_at?: string;
        },
        Record<string, never>
      >;
      expenses: Table<
        {
          id: string;
          shop_id: string;
          title: string;
          category: ExpenseCategory;
          amount_paise: number;
          incurred_at: string;
          payment_method: PaymentMethod;
          receipt_path: string | null;
          note: string | null;
          created_by: string | null;
          idempotency_key: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          title: string;
          category: ExpenseCategory;
          amount_paise: number;
          incurred_at: string;
          payment_method?: PaymentMethod;
          receipt_path?: string | null;
          note?: string | null;
          created_by?: string | null;
          idempotency_key?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          title?: string;
          category?: ExpenseCategory;
          amount_paise?: number;
          incurred_at?: string;
          payment_method?: PaymentMethod;
          receipt_path?: string | null;
          note?: string | null;
          updated_at?: string;
        }
      >;
      stock_movements: Table<
        {
          id: string;
          shop_id: string;
          product_id: string;
          base_unit: ProductBaseUnit;
          actor_id: string | null;
          direction: StockMovementDirection;
          reason: StockMovementReason;
          quantity_base_units: number;
          source_order_id: string | null;
          source_purchase_id: string | null;
          entry_unit_id: string | null;
          entry_unit_quantity: number | null;
          idempotency_key: string;
          note: string | null;
          created_at: string;
        },
        {
          id?: string;
          shop_id: string;
          product_id: string;
          base_unit: ProductBaseUnit;
          actor_id?: string | null;
          direction: StockMovementDirection;
          reason: StockMovementReason;
          quantity_base_units: number;
          source_order_id?: string | null;
          source_purchase_id?: string | null;
          entry_unit_id?: string | null;
          entry_unit_quantity?: number | null;
          idempotency_key: string;
          note?: string | null;
          created_at?: string;
        },
        Record<string, never>
      >;
      audit_events: Table<
        {
          id: string;
          shop_id: string;
          actor_id: string | null;
          action: string;
          entity_table: string;
          entity_id: string;
          old_values: Json | null;
          new_values: Json | null;
          request_id: string | null;
          created_at: string;
        },
        {
          id?: string;
          shop_id: string;
          actor_id?: string | null;
          action: string;
          entity_table: string;
          entity_id: string;
          old_values?: Json | null;
          new_values?: Json | null;
          request_id?: string | null;
          created_at?: string;
        },
        Record<string, never>
      >;
      orders: Table<
        {
          id: string;
          shop_id: string;
          customer_id: string;
          order_number: string;
          status: OrderStatus;
          reservation_status: 'none' | 'active' | 'released' | 'consumed';
          pickup_date: string;
          pickup_start_time: string;
          pickup_end_time: string;
          pickup_timezone: string;
          subtotal_paise: number;
          total_paise: number;
          customer_note: string | null;
          idempotency_key: string;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          customer_id: string;
          order_number: string;
          status?: OrderStatus;
          reservation_status?: 'none' | 'active' | 'released' | 'consumed';
          pickup_date: string;
          pickup_start_time: string;
          pickup_end_time: string;
          pickup_timezone?: string;
          subtotal_paise?: number;
          total_paise?: number;
          customer_note?: string | null;
          idempotency_key: string;
          created_at?: string;
          updated_at?: string;
        },
        {
          status?: OrderStatus;
          pickup_date?: string;
          pickup_start_time?: string;
          pickup_end_time?: string;
          subtotal_paise?: number;
          total_paise?: number;
          customer_note?: string | null;
          updated_at?: string;
        }
      >;
      order_items: Table<
        {
          id: string;
          shop_id: string;
          order_id: string;
          product_id: string;
          selling_unit_id: string;
          product_name_snapshot: string;
          selling_unit_code_snapshot: string;
          selling_unit_name_snapshot: string;
          selling_unit_quantity: number;
          selling_unit_base_quantity: number;
          quantity_base_units: number;
          base_unit: ProductBaseUnit;
          unit_price_paise: number;
          line_total_paise: number;
          created_at: string;
        },
        {
          id?: string;
          shop_id: string;
          order_id: string;
          product_id: string;
          selling_unit_id: string;
          product_name_snapshot: string;
          selling_unit_code_snapshot: string;
          selling_unit_name_snapshot: string;
          selling_unit_quantity: number;
          selling_unit_base_quantity: number;
          quantity_base_units: number;
          base_unit: ProductBaseUnit;
          unit_price_paise: number;
          line_total_paise: number;
          created_at?: string;
        },
        Record<string, never>
      >;
      order_events: Table<
        {
          id: string;
          shop_id: string;
          order_id: string;
          actor_id: string | null;
          from_status: OrderStatus;
          to_status: OrderStatus;
          reason: string | null;
          idempotency_key: string;
          request_payload: Json;
          result_updated_at: string;
          created_at: string;
        },
        Record<string, never>,
        Record<string, never>
      >;
      payments: Table<
        {
          id: string;
          shop_id: string;
          order_id: string;
          amount_paise: number;
          status: PaymentStatus;
          method: PaymentMethod;
          reference: string | null;
          note: string | null;
          recorded_by: string | null;
          idempotency_key: string;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          shop_id: string;
          order_id: string;
          amount_paise: number;
          status?: PaymentStatus;
          method: PaymentMethod;
          reference?: string | null;
          note?: string | null;
          recorded_by?: string | null;
          idempotency_key: string;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          amount_paise?: number;
          status?: PaymentStatus;
          method?: PaymentMethod;
          reference?: string | null;
          note?: string | null;
          recorded_by?: string | null;
          paid_at?: string | null;
          updated_at?: string;
        }
      >;
      payment_adjustments: Table<
        {
          id: string;
          shop_id: string;
          order_id: string;
          payment_id: string;
          adjustment_type: PaymentAdjustmentType;
          direction: PaymentAdjustmentDirection;
          amount_paise: number;
          method: PaymentMethod;
          reference: string | null;
          note: string;
          recorded_by: string | null;
          idempotency_key: string;
          created_at: string;
        },
        {
          id?: string;
          shop_id: string;
          order_id: string;
          payment_id: string;
          adjustment_type: PaymentAdjustmentType;
          direction: PaymentAdjustmentDirection;
          amount_paise: number;
          method: PaymentMethod;
          reference?: string | null;
          note: string;
          recorded_by?: string | null;
          idempotency_key: string;
          created_at?: string;
        },
        {
          reference?: string | null;
          note?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      save_my_profile: {
        Args: {
          p_full_name: string;
          p_phone_number: string;
          p_email: string | null;
          p_preferred_language: LanguageCode;
          p_fallback_languages: LanguageCode[];
          p_shop_id?: string | null;
          p_address?: Json | null;
        };
        Returns: undefined;
      };
      save_my_customer_address: {
        Args: {
          p_shop_id: string;
          p_address_id: string | null;
          p_address: Json;
          p_is_default: boolean;
        };
        Returns: string;
      };
      delete_my_customer_address: {
        Args: { p_shop_id: string; p_address_id: string };
        Returns: undefined;
      };
      add_customer_internal_note: {
        Args: { p_shop_id: string; p_customer_id: string; p_note: string };
        Returns: string;
      };
      get_public_product_availability: {
        Args: {
          p_shop_id: string;
          p_product_ids: string[];
        };
        Returns: {
          product_id: string;
          availability: string;
        }[];
      };
      create_customer_order: {
        Args: {
          p_shop_id: string;
          p_items: Json;
          p_pickup_date: string;
          p_pickup_start_time: string;
          p_pickup_end_time: string;
          p_customer_note: string | null;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      transition_shop_order: {
        Args: {
          p_shop_id: string;
          p_order_id: string;
          p_next_status: OrderStatus;
          p_expected_updated_at: string;
          p_reason: string | null;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      get_customer_order_timeline: {
        Args: { p_order_id: string };
        Returns: Json;
      };
      record_order_payment: {
        Args: {
          p_shop_id: string;
          p_order_id: string;
          p_amount_paise: number;
          p_method: PaymentMethod;
          p_status: PaymentStatus;
          p_reference: string | null;
          p_note: string | null;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      adjust_order_payment: {
        Args: {
          p_shop_id: string;
          p_payment_id: string;
          p_adjustment_type: PaymentAdjustmentType;
          p_direction: PaymentAdjustmentDirection;
          p_amount_paise: number;
          p_method: PaymentMethod;
          p_reference: string | null;
          p_note: string;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      get_payment_reconciliation: {
        Args: { p_shop_id: string; p_limit?: number };
        Returns: Json;
      };
      is_shop_owner: {
        Args: { target_shop_id: string };
        Returns: boolean;
      };
      has_shop_permission: {
        Args: {
          target_shop_id: string;
          requested_permission: ShopPermission;
        };
        Returns: boolean;
      };
      record_inventory_movement: {
        Args: {
          p_shop_id: string;
          p_product_id: string;
          p_selling_unit_id: string;
          p_quantity: number;
          p_direction: StockMovementDirection;
          p_reason: StockMovementReason;
          p_note: string | null;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      receive_stock_purchase: {
        Args: {
          p_shop_id: string;
          p_purchase_id: string;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      create_stock_purchase: {
        Args: {
          p_shop_id: string;
          p_supplier_name: string | null;
          p_purchased_on: string;
          p_invoice_reference: string | null;
          p_note: string | null;
          p_items: Json;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      cancel_stock_purchase: {
        Args: { p_shop_id: string; p_purchase_id: string; p_idempotency_key: string };
        Returns: Json;
      };
      create_shop_expense: {
        Args: {
          p_shop_id: string;
          p_title: string;
          p_category: ExpenseCategory;
          p_amount_paise: number;
          p_incurred_on: string;
          p_payment_method: PaymentMethod;
          p_note: string | null;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      attach_expense_receipt: {
        Args: { p_shop_id: string; p_expense_id: string; p_receipt_path: string };
        Returns: Json;
      };
      get_financial_report: {
        Args: { p_shop_id: string; p_start_date: string; p_end_date_exclusive: string };
        Returns: Json;
      };
      get_owner_dashboard: {
        Args: { p_shop_id: string };
        Returns: Json;
      };
      open_support_conversation: {
        Args: {
          p_shop_id: string;
          p_order_id: string | null;
          p_original_text: string;
          p_original_language: LanguageCode;
          p_idempotency_key: string;
        };
        Returns: string;
      };
      send_conversation_message: {
        Args: {
          p_conversation_id: string;
          p_original_text: string;
          p_original_language: LanguageCode;
          p_idempotency_key: string;
        };
        Returns: string;
      };
      mark_conversation_read: {
        Args: { p_conversation_id: string };
        Returns: undefined;
      };
      get_conversation_unread_count: {
        Args: { p_conversation_id: string };
        Returns: number;
      };
      create_voice_message_upload: {
        Args: {
          p_conversation_id: string;
          p_original_language: LanguageCode;
          p_mime_type: string;
          p_size_bytes: number;
          p_duration_ms: number;
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      complete_voice_message_upload: {
        Args: { p_voice_id: string };
        Returns: undefined;
      };
      delete_voice_message: {
        Args: { p_voice_id: string };
        Returns: undefined;
      };
      add_message_attachment: {
        Args: {
          p_message_id: string;
          p_storage_path: string;
          p_file_name: string;
          p_mime_type: string;
          p_size_bytes: number;
        };
        Returns: string;
      };
      assign_conversation: {
        Args: { p_conversation_id: string; p_staff_user_id: string };
        Returns: undefined;
      };
      report_close_conversation: {
        Args: { p_conversation_id: string; p_action: 'report' | 'close'; p_reason: string };
        Returns: undefined;
      };
      list_my_notifications: {
        Args: { p_limit?: number };
        Returns: Json;
      };
      mark_notification_read: {
        Args: { p_notification_id: string };
        Returns: boolean;
      };
      mark_all_notifications_read: {
        Args: Record<string, never>;
        Returns: number;
      };
      save_voice_guidance_preference: {
        Args: { p_enabled: boolean };
        Returns: undefined;
      };
      search_operational_orders: {
        Args: {
          p_shop_id: string;
          p_search: string;
          p_status: string | null;
          p_pickup_date: string | null;
          p_product_id: string | null;
          p_payment_state: string | null;
          p_offset: number;
          p_limit: number;
        };
        Returns: Json;
      };
      search_operational_products: {
        Args: {
          p_shop_id: string;
          p_search: string;
          p_category_id: string | null;
          p_low_stock_only: boolean;
          p_offset: number;
          p_limit: number;
        };
        Returns: Json;
      };
      search_operational_customers: {
        Args: { p_shop_id: string; p_search: string; p_offset: number; p_limit: number };
        Returns: Json;
      };
      export_operational_data: {
        Args: {
          p_shop_id: string;
          p_export_type: 'orders' | 'inventory' | 'customers';
          p_filters: Json;
          p_limit: number;
        };
        Returns: Json;
      };
      create_call_session: {
        Args: {
          p_conversation_id: string;
          p_kind: 'audio' | 'video';
          p_idempotency_key: string;
        };
        Returns: string;
      };
      update_call_session: {
        Args: { p_call_id: string; p_action: 'accept' | 'reject' | 'miss' | 'cancel' | 'end' };
        Returns: 'created' | 'ringing' | 'accepted' | 'rejected' | 'missed' | 'ended' | 'cancelled';
      };
      configure_translated_call: {
        Args: {
          p_call_id: string;
          p_spoken_language: 'te-IN' | 'en-US' | 'hi-IN';
          p_listening_language: 'te-IN' | 'en-US' | 'hi-IN';
          p_audio_mode: 'original' | 'translated';
          p_captions_enabled: boolean;
        };
        Returns: string;
      };
      register_device_push_token: {
        Args: { p_shop_id: string; p_platform: 'ios' | 'android'; p_token: string };
        Returns: string;
      };
      remove_device_push_token: {
        Args: { p_shop_id: string; p_token: string };
        Returns: boolean;
      };
      save_notification_preferences: {
        Args: {
          p_shop_id: string;
          p_push_enabled: boolean;
          p_sms_enabled: boolean;
          p_whatsapp_enabled: boolean;
          p_order_updates: boolean;
          p_payment_updates: boolean;
          p_low_stock_alerts: boolean;
        };
        Returns: string;
      };
      list_shop_staff: {
        Args: { p_shop_id: string };
        Returns: Json;
      };
      invite_shop_staff: {
        Args: {
          p_shop_id: string;
          p_email: string;
          p_permissions: string[];
          p_idempotency_key: string;
        };
        Returns: Json;
      };
      update_shop_staff_permissions: {
        Args: {
          p_shop_id: string;
          p_membership_id: string;
          p_permissions: string[];
        };
        Returns: Json;
      };
      suspend_shop_staff: {
        Args: { p_shop_id: string; p_membership_id: string };
        Returns: Json;
      };
      accept_shop_staff_invitation: {
        Args: { p_shop_id: string };
        Returns: Json;
      };
      submit_shop_owner_application: {
        Args: {
          p_store_name: string;
          p_store_city: string;
          p_support_phone?: string | null;
        };
        Returns: string;
      };
      approve_shop_owner_application: {
        Args: { p_application_id: string };
        Returns: Json;
      };
      reject_shop_owner_application: {
        Args: { p_application_id: string };
        Returns: Json;
      };
      get_inventory_movements: {
        Args: {
          p_shop_id: string;
          p_limit?: number;
        };
        Returns: {
          movement_id: string;
          shop_id: string;
          product_id: string;
          base_unit: ProductBaseUnit;
          actor_id: string | null;
          actor_name: string | null;
          direction: StockMovementDirection;
          reason: StockMovementReason;
          quantity_base_units: number;
          entry_unit_id: string | null;
          entry_unit_quantity: number | null;
          source_purchase_id: string | null;
          idempotency_key: string;
          note: string | null;
          created_at: string;
        }[];
      };
    };
    Enums: {
      language_code: LanguageCode;
      user_role: UserRole;
      product_base_unit: ProductBaseUnit;
      shop_permission: ShopPermission;
      stock_movement_direction: StockMovementDirection;
      stock_movement_reason: StockMovementReason;
      purchase_status: 'draft' | 'received' | 'cancelled';
      payment_method: PaymentMethod;
      payment_status: PaymentStatus;
      payment_adjustment_type: PaymentAdjustmentType;
      payment_adjustment_direction: PaymentAdjustmentDirection;
      expense_category: ExpenseCategory;
    };
    CompositeTypes: Record<string, never>;
  };
};

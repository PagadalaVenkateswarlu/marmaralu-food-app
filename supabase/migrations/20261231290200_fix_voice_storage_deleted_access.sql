drop policy if exists voice_messages_storage_select_participant on storage.objects;
drop policy if exists voice_messages_storage_insert_participant on storage.objects;
drop policy if exists voice_messages_storage_delete_participant on storage.objects;

create policy voice_messages_storage_select_participant
  on storage.objects for select to authenticated
  using (
    bucket_id = 'voice-messages'
    and public.can_access_conversation(
      ((storage.foldername(name))[2])::uuid
    )
    and exists (
      select 1
      from public.voice_messages as voice
      where voice.shop_id::text = (storage.foldername(name))[1]
        and voice.conversation_id::text = (storage.foldername(name))[2]
        and voice.status <> 'deleted'
        and (
          voice.original_audio_path = name
          or voice.id::text = (storage.foldername(name))[3]
        )
    )
  );

create policy voice_messages_storage_insert_participant
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'voice-messages'
    and public.can_access_conversation(
      ((storage.foldername(name))[2])::uuid
    )
  );

create policy voice_messages_storage_delete_participant
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'voice-messages'
    and public.can_access_conversation(
      ((storage.foldername(name))[2])::uuid
    )
  );

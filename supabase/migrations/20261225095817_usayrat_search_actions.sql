-- A participating search marks its own UUID. A selection carries the UUID of
-- that search only. Unmarked searches (including older clients) stay out of
-- the denominator. No lookup or change to event read/insert permissions.
set local lock_timeout = '4s';
alter table public.directory_analytics_events
  add column origin_search_id uuid,
  add constraint directory_search_action_scope check (
    origin_search_id is null or (
      event_id is not null and (
        (event_type='directory_search' and event_id=origin_search_id
          and coalesce(search_kind,'') in ('intent','suggestion')
          and coalesce(result_count,0)>0 and length(btrim(coalesce(search_term,'')))>=2)
        or (event_type in ('view_listing','phone_click','whatsapp_click','maps_click')
          and nullif(listing_id,'') is not null and event_id<>origin_search_id)
      )
    )
  );

create or replace function usayrat_reporting.audience(p_days integer, p_engaged boolean, p_village text, p_places jsonb)
returns jsonb language plpgsql stable security definer set search_path=''
as $body$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_from date := v_today - (p_days-1);
  v_tracking timestamptz;
begin
  if auth.uid() is null or public.is_directory_admin() is not true then
    raise exception 'Admin required' using errcode='42501';
  end if;
  if p_days is null or p_days not in (1,7,30) or p_engaged is null or length(p_village)>100
     or jsonb_typeof(p_places) is distinct from 'object' or octet_length(p_places::text)>64000 then
    raise exception 'Invalid reporting parameters' using errcode='22023';
  end if;
  select measurement_started_at into v_tracking from directory_internal.settings;
  return (
    with events as materialized (
      select (created_at at time zone 'Africa/Cairo')::date as day, created_at, visitor_id, session_id, event_type,
        event_id, origin_search_id, listing_id,
        source_path, category, village, search_term, result_count, search_kind, search_contact, search_vehicle, search_destination,
        case
          when lower(utm_source) in ('google','facebook','instagram','whatsapp','tiktok','bing') then lower(utm_source)
          when referrer ~* '^https?://([a-z0-9-]+[.])*google[.](com|com[.]eg|com[.]sa|co[.]uk)(/|$)' then 'google'
          when referrer ~* '^https?://([a-z0-9-]+[.])*(facebook[.]com|fb[.]me)(/|$)' then 'facebook'
          when referrer ~* '^https?://([a-z0-9-]+[.])*instagram[.]com(/|$)' then 'instagram'
          when referrer ~* '^https?://([a-z0-9-]+[.])*(whatsapp[.]com|wa[.]me)(/|$)' then 'whatsapp'
          when nullif(referrer,'') is null or referrer ~* '^https?://(www[.])?usayrat[.]online(/|$)' then 'unknown'
          else 'other' end as channel
      from public.directory_analytics_events
      where created_at >= greatest(v_from::timestamp at time zone 'Africa/Cairo',v_tracking) and created_at <= now()
        and visitor_id ~ '^[A-Za-z0-9_-]{8,80}$' and session_id ~ '^[A-Za-z0-9_-]{8,80}$'
        and source_path ~ '^/([^/]|$)' and source_path !~* '^/(admin|api)(/|$)'
        and source_path !~ '[?#]' and page_url ~ '^https://(www[.])?usayrat[.]online/'
    ), sessions as materialized (
      select day, visitor_id, session_id,
        (count(distinct source_path) filter(where event_type='page_view') >= 2
          and max(created_at) filter(where event_type='page_view') - min(created_at) filter(where event_type='page_view') >= interval '5 seconds')
        or bool_or(event_type in ('phone_click','whatsapp_click','maps_click','favorite_add','engaged_visit')
          or (event_type='directory_search' and search_kind in ('intent','suggestion') and length(btrim(search_term))>=2)) is true as engaged,
        (array_agg(channel order by created_at) filter(where event_type='page_view'))[1] as channel
      from events group by day,visitor_id,session_id having bool_or(event_type='page_view')
    ), daily_people as (
      select s.day,s.visitor_id,bool_or(s.engaged) engaged,count(distinct e.source_path) pages,count(*) views
      from sessions s join events e using(day,visitor_id,session_id)
      where e.event_type='page_view' group by s.day,s.visitor_id
    ), first_visits as (
      select visitor_id, min((created_at at time zone 'Africa/Cairo')::date) as day
      from public.directory_analytics_events where event_type='page_view' and created_at>=v_tracking
        and visitor_id is not null and source_path ~ '^/([^/]|$)' and source_path !~* '^/(admin|api)(/|$)'
        and page_url ~ '^https://(www[.])?usayrat[.]online/'
      group by visitor_id
    ), series as (
      select c.day::date as date, c.day::date >= (v_tracking at time zone 'Africa/Cairo')::date measured,
        c.day::date in (v_today,(v_tracking at time zone 'Africa/Cairo')::date) partial,
        count(d.visitor_id) visitors, count(*) filter(where d.engaged) engaged, coalesce(sum(d.views),0) views,
        count(*) filter(where d.pages>=2) navigators, count(f.visitor_id) as "newVisitors"
      from generate_series(v_from::timestamp,v_today::timestamp,interval '1 day') c(day)
      left join daily_people d on c.day::date=d.day left join first_visits f on f.day=d.day and f.visitor_id=d.visitor_id
      group by c.day
    ), search_rows as materialized (
      select e.*, s.engaged, lower(trim(regexp_replace(translate(e.search_term,
        'أإآٱىةؤئـًٌٍَُِّْٰ','اااايهوي'), '[[:space:]]+', ' ', 'g'))) as norm
      from events e join sessions s using(day,visitor_id,session_id)
      where e.event_type='directory_search' and (not p_engaged or s.engaged)
        and e.result_count is not null
        and (e.search_term is null or (e.search_term !~ '[@:/]' and length(regexp_replace(e.search_term,'[^0-9٠-٩۰-۹]','','g')) < 7))
    ), scoped as materialized (
      select *,coalesce(nullif(nullif(village,''),'all'),p_places->>norm,'all') as area
      from search_rows
      where p_village='all' or coalesce(nullif(nullif(village,''),'all'),p_places->>norm,'all')=p_village
    ), phrases as (
      select *, row_number() over(partition by visitor_id,session_id,norm,area,coalesce(village,'all'),coalesce(category,'all'),
        coalesce(search_contact,'all'),coalesce(search_vehicle,'all'),coalesce(search_destination,'all')
        order by created_at desc, result_count desc) as attempt
      from scoped where length(norm)>=2 and search_kind is distinct from 'navigation'
        and norm not in ('test','testing','admin','administrator','asdf','qwerty','تجربه','اختبار')
    ), demand as materialized (
      select *, case
        when p_places ? norm then null
        when norm ~ '(^| )(ال)?(ترزيه?|خياط(ه|ين|ات)?|حياكه|تفصيل)( |$)' then 'الخياطة والتفصيل'
        when norm ~ '(^| )(ال)?(جلابيه|جلابيات|جلاليب)( |$)' then 'الجلابيات'
        when norm ~ '(تغذي[ه]?|تخسيس)' then 'التغذية'
        when norm ~ '(اسنان|تقويم الاسنان)' then 'طب الأسنان'
        when norm ~ '(صيدلي|ادويه|دواء)' then 'الصيدليات'
        when norm ~ '(تحليل|تحاليل|معمل|مختبر)' then 'معامل التحاليل'
        when norm ~ '(دكتور|دكاتر|طبيب|عياد|اطباء)' then 'الأطباء والعيادات'
        when norm ~ '(مستشفي|وحده صحي|تمريض)' then 'الخدمات الصحية'
        when norm ~ '(مدرسه|مدارس|ابتدايي|اعدادي)' then 'المدارس'
        when norm ~ '(حضانه|حضانات|روضه)' then 'الحضانات'
        when norm ~ '(سباك|سباكه)' then 'السباكة'
        when norm ~ '(كهربا)' then 'الكهرباء'
        when norm ~ '(نجار|موبيليا)' then 'النجارة'
        when norm ~ '(حداد|نقاش|حرفي|صنايعي|تكييف|صيانه)' then 'الحرف والصيانة'
        when norm ~ '(مواصل|نقل|سواق|موقف|ميكروباص|توك توك|تاكسي)' then 'المواصلات'
        when norm ~ '(ملابس|ازياء)' then 'محلات الملابس'
        when norm ~ '(مطعم|مطاعم|كشري|وجبات|مشويات|بيتزا)' then 'المطاعم'
        when norm ~ '(محامي|محام |محاماه|محامين)' then 'المحاماة'
        when norm ~ '(جمعيه زراعيه|زراعه)' then 'الخدمات الزراعية'
        when norm ~ '(بريد|حكوم|سجل مدني|شرطه)' then 'الخدمات الحكومية'
        when norm ~ '(ماذون|زواج)' then 'المأذون'
        when norm ~ '(مسجد|مساجد|كنيسه|كنايس)' then 'دور العبادة'
        when norm ~ '(محل|متجر|سوبر ماركت|بقال|مكتبه)' then 'المحلات'
        else null end as service
      from phrases where attempt=1
    ), journeys as materialized (
      -- Count a search once per outcome even across several results or taps.
      select d.event_id,d.visitor_id,d.service,d.created_at,
        count(a.event_id)>0 as acted,
        count(*) filter(where a.event_type='view_listing')>0 as opened,
        count(*) filter(where a.event_type in ('phone_click','whatsapp_click'))>0 as contacted,
        count(*) filter(where a.event_type in ('phone_click','whatsapp_click')
          and a.source_path ~ '^/directory(/|$)')>0 as direct,
        count(*) filter(where a.event_type='phone_click')>0 as phone,
        count(*) filter(where a.event_type='whatsapp_click')>0 as whatsapp,
        count(*) filter(where a.event_type='maps_click')>0 as maps
      from demand d left join events a
        on a.origin_search_id=d.event_id and a.session_id=d.session_id and a.visitor_id=d.visitor_id
        and a.created_at>=d.created_at and a.created_at<d.created_at + interval '10 minutes'
        and a.event_type in ('view_listing','phone_click','whatsapp_click','maps_click')
        and a.listing_id is not null
      where d.search_kind in ('intent','suggestion') and d.result_count>0 and d.origin_search_id=d.event_id
      group by d.event_id,d.visitor_id,d.service,d.created_at
    ), journey_services as (
      select coalesce(service,'خدمات وعبارات أخرى') as service,
        count(*) searches,count(distinct visitor_id) visitors,
        count(*) filter(where opened) opened,count(*) filter(where contacted) contacted,
        count(*) filter(where direct) direct,count(*) filter(where phone) phone,
        count(*) filter(where whatsapp) whatsapp,count(*) filter(where maps) maps,
        count(*) filter(where not acted and created_at<=now()-interval '10 minutes') inactive,
        count(*) filter(where not acted and created_at>now()-interval '10 minutes') pending
      from journeys group by service
    ), timeline as (
      -- Match the exact same phrase and filters across sessions. Keep only
      -- the final attempt per session, as for the headline search metrics.
      select d.*, max(created_at) filter(where result_count=0) over (
        partition by norm,area,coalesce(village,'all'),coalesce(category,'all'),
          coalesce(search_contact,'all'),coalesce(search_vehicle,'all'),coalesce(search_destination,'all')
      ) as last_miss_at
      from demand d
    ), terms as (
      select (array_agg(search_term order by created_at desc))[1] query, area village,
        coalesce(village,'all') as "filterVillage", coalesce(category,'all') as category,
        coalesce(search_contact,'all') contact,coalesce(search_vehicle,'all') vehicle,coalesce(search_destination,'all') destination,
        max(service) service, count(*) searches, count(distinct visitor_id) visitors,
        count(*) filter(where result_count=0) missed, count(distinct visitor_id) filter(where result_count=0) as "missedVisitors",
        max(last_miss_at) as "lastMiss",
        count(distinct visitor_id) filter(where search_kind in ('intent','suggestion')
          and result_count>0 and created_at>last_miss_at) as "laterVisitors"
      from timeline group by norm,area,coalesce(village,'all'),coalesce(category,'all'),
        coalesce(search_contact,'all'),coalesce(search_vehicle,'all'),coalesce(search_destination,'all')
    ), services as (
      select service, count(distinct visitor_id) visitors, count(*) searches,
        count(*) filter(where result_count=0) missed, count(distinct visitor_id) filter(where result_count=0) as "missedVisitors"
      from demand where service is not null group by service
      order by visitors desc,searches desc,service limit 20
    ), places as (
      select area village, count(distinct visitor_id) visitors,count(*) searches, count(*) filter(where result_count=0) missed
      from demand group by area order by visitors desc,searches desc,area limit 15
    ), channels as (
      select channel,count(distinct (visitor_id,session_id)) sessions,
        count(distinct (visitor_id,session_id)) filter(where engaged) engaged from sessions group by channel
    ), top_pages as (
      select source_path path,count(*) views,count(distinct visitor_id) visitors
      from events where event_type='page_view' group by source_path order by views desc,path limit 12
    ), actions as (
      select category,count(distinct visitor_id) visitors,count(*) filter(where event_type='phone_click') phone,
        count(*) filter(where event_type='whatsapp_click') whatsapp,count(*) filter(where event_type='maps_click') maps
      from events join sessions using(day,visitor_id,session_id)
      where event_type in ('phone_click','whatsapp_click','maps_click') group by category order by visitors desc,category
    )
    select jsonb_build_object(
      'generatedAt',now(),'measurementStartedAt',v_tracking,'days',p_days,'engagedOnly',p_engaged,'village',p_village,
      'lastPageViewAt',(select max(created_at) from events where event_type='page_view'),
      'audience',(select jsonb_build_object('visitors',count(distinct visitor_id),'engaged',count(distinct visitor_id) filter(where engaged),
        'sessions',count(distinct (visitor_id,session_id)),'activeSessions',count(distinct (visitor_id,session_id)) filter(where engaged))
        from sessions),
      'dailySeries',(select jsonb_agg(to_jsonb(d) order by d.date) from series d),
      'topPages',coalesce((select jsonb_agg(to_jsonb(t) order by views desc,path) from top_pages t),'[]'),
      'channels',coalesce((select jsonb_agg(to_jsonb(c) order by sessions desc,channel) from channels c),'[]'),
      'actions',coalesce((select jsonb_agg(to_jsonb(a) order by visitors desc,category) from actions a),'[]'),
      'journey',(select jsonb_build_object(
        'searches',count(*),'visitors',count(distinct visitor_id),
        'opened',count(*) filter(where opened),'contacted',count(*) filter(where contacted),
        'direct',count(*) filter(where direct),'phone',count(*) filter(where phone),
        'whatsapp',count(*) filter(where whatsapp),'maps',count(*) filter(where maps),
        'inactive',count(*) filter(where not acted and created_at<=now()-interval '10 minutes'),
        'pending',count(*) filter(where not acted and created_at>now()-interval '10 minutes'),
        'services',coalesce((select jsonb_agg(to_jsonb(j) order by visitors desc,searches desc,service)
          from journey_services j),'[]')) from journeys),
      'search',(select jsonb_build_object('searches',count(*),'visitors',count(distinct visitor_id),
        'missed',count(*) filter(where result_count=0),'missedVisitors',count(distinct visitor_id) filter(where result_count=0),
        'classified',count(*) filter(where service is not null),
        'raw',(select count(*) from phrases),'rawMissed',(select count(*) from phrases where result_count=0),
        'filters',(select count(*) from scoped where coalesce(length(norm),0)<2),
        'navigation',(select count(*) from scoped where length(norm)>=2 and search_kind='navigation'),
        'legacy',(select count(*) from demand where search_kind is null)) from demand),
      'services',coalesce((select jsonb_agg(to_jsonb(s) order by visitors desc,searches desc,service) from services s),'[]'),
      'places',coalesce((select jsonb_agg(to_jsonb(p) order by visitors desc,searches desc,village) from places p),'[]'),
      'popular',coalesce((select jsonb_agg(to_jsonb(t) order by visitors desc,searches desc,query) from
        (select * from terms order by visitors desc,searches desc,query limit 15) t),'[]'),
      'gapCount',(select count(*) from terms where missed>0),
      'gaps',coalesce((select jsonb_agg(to_jsonb(t) order by "missedVisitors" desc,missed desc,"lastMiss" desc) from
        (select * from terms where missed>0 order by "missedVisitors" desc,missed desc,"lastMiss" desc limit 60) t),'[]')
    )
  );
end;
$body$;

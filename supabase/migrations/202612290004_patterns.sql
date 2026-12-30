create table public.patterns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  explanation text not null default '' check (char_length(explanation) <= 10000),
  clues text not null default '' check (char_length(clues) <= 10000),
  when_to_use text not null default '' check (char_length(when_to_use) <= 10000),
  approach text not null default '' check (char_length(approach) <= 10000),
  python_template text not null default '' check (char_length(python_template) <= 25000),
  complexity text not null default '' check (char_length(complexity) <= 10000),
  mistakes text not null default '' check (char_length(mistakes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, id)
);
create table public.problem_patterns (
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  problem_id uuid not null,
  pattern_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, problem_id, pattern_id),
  foreign key (owner_id, problem_id) references public.problems(owner_id, id) on delete cascade,
  foreign key (owner_id, pattern_id) references public.patterns(owner_id, id) on delete cascade
);
create table public.pattern_topics (
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  pattern_id uuid not null,
  topic_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, pattern_id, topic_id),
  foreign key (owner_id, pattern_id) references public.patterns(owner_id, id) on delete cascade,
  foreign key (owner_id, topic_id) references public.topics(owner_id, id) on delete cascade
);
create index patterns_by_name on public.patterns (owner_id, name);
create index patterns_to_problems on public.problem_patterns (owner_id, pattern_id);
create index topics_to_patterns on public.pattern_topics (owner_id, topic_id);

do $$
declare t text;
begin
  foreach t in array array['patterns','problem_patterns','pattern_topics'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_data on public.%I to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t);
    execute format('create trigger update_timestamp before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

create function public.write_pattern(pattern uuid, fields jsonb, topic_ids uuid[])
returns uuid language plpgsql set search_path = '' as $$
declare current_id uuid;
begin
  if pattern is null then
    insert into public.patterns (name, explanation, clues, when_to_use, approach, python_template, complexity, mistakes)
    values (fields->>'name', fields->>'explanation', fields->>'clues', fields->>'when_to_use', fields->>'approach',
      fields->>'python_template', fields->>'complexity', fields->>'mistakes') returning id into current_id;
  else
    update public.patterns set name = fields->>'name', explanation = fields->>'explanation', clues = fields->>'clues',
      when_to_use = fields->>'when_to_use', approach = fields->>'approach', python_template = fields->>'python_template',
      complexity = fields->>'complexity', mistakes = fields->>'mistakes'
    where owner_id = auth.uid() and id = pattern returning id into strict current_id;
  end if;
  delete from public.pattern_topics where owner_id = auth.uid() and pattern_id = current_id
    and not(topic_id = any(topic_ids));
  insert into public.pattern_topics (pattern_id, topic_id)
    select current_id, topic_id from unnest(topic_ids) as topics(topic_id) on conflict do nothing;
  return current_id;
end;
$$;
revoke all on function public.write_pattern(uuid,jsonb,uuid[]) from public, anon;
grant execute on function public.write_pattern(uuid,jsonb,uuid[]) to authenticated;

create function public.set_problem_patterns(problem uuid, pattern_ids uuid[])
returns void language plpgsql set search_path = '' as $$
begin
  perform 1 from public.problems where owner_id = auth.uid() and id = problem for update;
  if not found then raise exception 'Problem not found'; end if;
  delete from public.problem_patterns where owner_id = auth.uid() and problem_id = problem
    and not(pattern_id = any(pattern_ids));
  insert into public.problem_patterns (problem_id, pattern_id)
    select problem, pattern_id from unnest(pattern_ids) as patterns(pattern_id) on conflict do nothing;
end;
$$;
revoke all on function public.set_problem_patterns(uuid,uuid[]) from public, anon;
grant execute on function public.set_problem_patterns(uuid,uuid[]) to authenticated;

create function public.seed_patterns_for(account uuid)
returns void language sql set search_path = '' as $sql$
  with catalog(name, explanation, clues, use_case, approach, template, complexity, mistakes, topic_names) as (values
    ('Two Pointers','Coordinate two indices to avoid checking every pair individually.',
     'Sorted input, pairs, palindromes, or in-place partitions.','A comparison rules out a range of candidates.',
     'State what the unvisited range represents. Move only the pointer whose candidates cannot satisfy the condition.',
     $py$def pair_sum(nums, target):
    left, right = 0, len(nums) - 1
    while left < right:
        total = nums[left] + nums[right]
        if total == target:
            return left, right
        if total < target:
            left += 1
        else:
            right -= 1
    return None$py$,'O(n) time on sorted input and O(1) extra space. Sorting may dominate.','Moving both pointers can discard a valid pair.',array['Arrays','Two Pointers']),
    ('Sliding Window','Maintain the state of a contiguous range while extending or shrinking it.',
     'Longest or shortest substring, fixed-size segment, contiguous elements.','Updates to the two ends are cheaper than recomputing the whole segment.',
     'Expand the right edge, update state, then shrink from the left when the window violates its condition.',
     $py$def max_window_sum(nums, k):
    if not 1 <= k <= len(nums):
        raise ValueError("invalid window size")
    window = sum(nums[i] for i in range(k))
    best = window
    for right in range(k, len(nums)):
        window += nums[right] - nums[right - k]
        best = max(best, window)
    return best$py$,'O(n) time when each end advances at most n times. Space depends on window state.','Variable-size sum windows may fail with negative numbers.',array['Arrays','Strings','Sliding Window']),
    ('Prefix Sum','Precompute cumulative values to answer range sums with subtraction.',
     'Many range sums, subarray counts, cumulative differences.','The aggregate supports removing a prefix from a larger prefix.',
     'Start with a zero prefix. For a half-open range [left, right), subtract prefix[left] from prefix[right].',
     $py$from itertools import accumulate

def range_sums(nums, queries):
    prefix = list(accumulate(nums, initial=0))
    return [prefix[right] - prefix[left] for left, right in queries]$py$,
     'O(n) preprocessing, O(1) per range, and O(n) storage.','Mixing inclusive and exclusive range endpoints.',array['Arrays']),
    ('Hashing','Use a map or set to recall information about previously seen items.',
     'Duplicates, frequency counts, lookups, complements.','Fast membership or counting can replace repeated scans.',
     'Choose a stable key. Read previously stored information before inserting the current item when indices must differ.',
     $py$def two_sum(nums, target):
    seen = {}
    for i, value in enumerate(nums):
        if target - value in seen:
            return seen[target - value], i
        seen[value] = i
    return None$py$,'Expected O(n) time and O(n) extra space for a single pass.','Assuming sets retain counts or checking after inserting the same item.',array['Hashing','Arrays']),
    ('Binary Search','Discard half the search range using an ordered or monotonic condition.',
     'Sorted data, first feasible value, or a boundary between false and true.','The predicate changes truth value at most once.',
     'Choose interval bounds and define whether the answer may be the upper bound. Preserve that invariant on every update.',
     $py$def lower_bound(nums, target):
    lo, hi = 0, len(nums)
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid
    return lo$py$,'O(log n) predicate checks and O(1) auxiliary space.','Using a non-monotonic predicate or forgetting the missing-target case.',array['Binary Search','Arrays']),
    ('Fast and Slow Pointers','Advance two references at different speeds.',
     'Linked-list cycles, midpoint, repeated transitions.','Each node or state leads deterministically to the next one.',
     'Move one pointer by one step and the other by two. Test convergence after advancing.',
     $py$def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False$py$,'O(n) time and O(1) extra space for a finite linked list.','Dereferencing fast.next without checking it.',array['Linked Lists']),
    ('Monotonic Stack','Keep unresolved indices in an ordered stack.',
     'Next bigger or smaller element, histogram rectangles, span.','A new value resolves earlier values in reverse insertion order.',
     'Pop while the current value resolves the top. Save indices when distances or widths matter.',
     $py$def next_greater(nums):
    answer = [-1] * len(nums)
    stack = []
    for i, value in enumerate(nums):
        while stack and nums[stack[-1]] < value:
            answer[stack.pop()] = value
        stack.append(i)
    return answer$py$,'O(n) amortized time and O(n) extra space.','Choosing the wrong comparison for duplicates.',array['Stack and Queue','Arrays']),
    ('BFS','Explore vertices by increasing number of edges from a starting point.',
     'Unweighted shortest path, levels, or minimum number of moves.','Each move has the same cost.',
     'Enqueue the start. Mark states when enqueued and expand neighbors from the front.',
     $py$from collections import deque

def distances(graph, start):
    distance = {start: 0}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        for neighbor in graph.get(node, ()):
            if neighbor not in distance:
                distance[neighbor] = distance[node] + 1
                queue.append(neighbor)
    return distance$py$,'O(V + E) time and O(V) extra space for adjacency lists.','Marking states only when dequeued can enqueue duplicates.',array['Graphs','Trees']),
    ('DFS','Explore a branch fully before coming back to alternatives.',
     'Connected components, reachability, traversal, or dependency analysis.','Depth-first ordering or a path-based invariant helps solve the task.',
     'Maintain a visited set. Explore adjacency using a stack or recursion.',
     $py$def reachable(graph, start):
    visited = {start}
    stack = [start]
    while stack:
        for neighbor in graph.get(stack.pop(), ()):
            if neighbor not in visited:
                visited.add(neighbor)
                stack.append(neighbor)
    return visited$py$,'O(V + E) time and O(V) extra space.','Forgetting visited state or the recursion depth limit.',array['Graphs','Trees','Recursion']),
    ('Backtracking','Explore candidate choices while restoring state between branches.',
     'Enumerate combinations, permutations, or constrained assignments.','Partial candidates can be extended and sometimes rejected early.',
     'Define terminal state, choose, recurse, and undo. Copy mutable state when saving an answer.',
     $py$def subsets(values):
    result, path = [], []
    def visit(start):
        result.append(path.copy())
        for i in range(start, len(values)):
            path.append(values[i])
            visit(i + 1)
            path.pop()
    visit(0)
    return result$py$,'Enumerating subsets takes O(n * 2^n) time including output and O(n) recursion space.','Saving references to mutable paths or forgetting to undo.',array['Backtracking','Recursion']),
    ('Greedy','Take a locally optimal choice when it can be proven safe.',
     'Interval selection, resource ordering, or exchange arguments.','An optimal solution can be transformed to include the chosen action.',
     'Prove the selection rule, order candidates if needed, and take each compatible choice.',
     $py$def max_compatible_intervals(intervals):
    end = float("-inf")
    chosen = []
    for start, finish in sorted(intervals, key=lambda item: item[1]):
        if start >= end:
            chosen.append((start, finish))
            end = finish
    return chosen$py$,'Sorting often costs O(n log n), followed by a linear scan.','Picking by intuition without checking a counterexample or proving the rule.',array['Greedy']),
    ('Dynamic Programming','Compute each useful subproblem once and reuse its answer.',
     'Overlapping subproblems, optimal scores, counts, or choices with dependencies.','The answer depends on a compact state and previously computed results.',
     'Define the state, recurrence, base case, and evaluation order before optimizing memory.',
     $py$def max_nonadjacent_sum(nums):
    two_back = previous = 0
    for value in nums:
        two_back, previous = previous, max(previous, two_back + value)
    return previous$py$,'Time is states × transitions per state. Memory can shrink when older states are no longer needed.','Omitting state needed to make the recurrence independent of earlier choices.',array['Dynamic Programming','Recursion']),
    ('Heap','Keep access to the current minimum or maximum while items change.',
     'Top K, repeated priority extraction, or merging sorted streams.','Only the highest priority item must be directly accessible.',
     'Push candidates with their priority. For top K largest, retain a bounded min-heap.',
     $py$from heapq import heappush, heapreplace

def keep_largest(nums, k):
    if k <= 0:
        return []
    heap = []
    for value in nums:
        if len(heap) < k:
            heappush(heap, value)
        elif value > heap[0]:
            heapreplace(heap, value)
    return sorted(heap, reverse=True)$py$,
     'O(n log k) time for a bounded heap, plus sorting retained items, and O(k) space.','Treating the internal heap array as sorted.',array['Heaps']),
    ('Union Find','Track disjoint components while efficiently joining them.',
     'Repeated connectivity queries, undirected cycle checks, or Kruskal’s algorithm.','Components merge and do not split.',
     'Represent each set with a root. Compress paths on lookup and attach smaller sets to larger ones.',
     $py$class UnionFind:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n

    def find(self, i):
        while i != self.parent[i]:
            self.parent[i] = self.parent[self.parent[i]]
            i = self.parent[i]
        return i

    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b:
            return False
        if self.size[a] < self.size[b]:
            a, b = b, a
        self.parent[b] = a
        self.size[a] += self.size[b]
        return True$py$,'Near-constant amortized cost per operation and O(n) space.','Joining original vertices instead of their roots.',array['Graphs'])
  ), inserted as (
    insert into public.patterns (owner_id, name, explanation, clues, when_to_use, approach, python_template, complexity, mistakes)
    select account, name, explanation, clues, use_case, approach, template, complexity, mistakes from catalog
    returning id, name
  )
  insert into public.pattern_topics (owner_id, pattern_id, topic_id)
  select account, inserted.id, t.id from inserted join catalog using (name)
  join public.topics t on t.owner_id = account and t.name = any(catalog.topic_names);
$sql$;
revoke all on function public.seed_patterns_for(uuid) from public, anon, authenticated;

create function public.seed_patterns()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_patterns_for(new.id);
  return new;
end;
$$;
revoke all on function public.seed_patterns() from public, anon, authenticated;
-- Trigger names sort alphabetically, so topics must be created first.
create trigger seed_z_vault_patterns after insert on public.profiles for each row execute function public.seed_patterns();
select public.seed_patterns_for(id) from public.profiles;

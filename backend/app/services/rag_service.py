"""RAG service - in-memory question bank with matching and scoring."""

import random
from datetime import datetime

from ..models.schemas import (
    Difficulty,
    QuestionType,
    QuestionSummary,
    QuestionDetail,
    RagMatchResponse,
    RagAnswerResponse,
    DocumentUploadResponse,
)
from .llm_service import llm_service


def _q(
    qid: int,
    code: str,
    qtype: str,
    category: str,
    subcategory: str | None,
    difficulty: str,
    title: str,
    content: str,
    reference_answer: str,
    tags: list[str],
    positions: list[str],
) -> dict:
    """Helper to build a question dict."""
    return {
        "id": qid,
        "question_code": code,
        "type": qtype,
        "category": category,
        "subcategory": subcategory,
        "difficulty": difficulty,
        "title": title,
        "content": content,
        "reference_answer": reference_answer,
        "tags": tags,
        "positions": positions,
        "review_status": "approved",
    }


# ===== In-memory question bank (31 questions) =====

_QUESTION_BANK: list[dict] = [
    # --- Python (5) ---
    _q(1, "PY-001", "concept", "Python", "Basics", "easy",
       "Python中可变类型与不可变类型的区别",
       "请解释Python中可变类型（mutable）与不可变类型（immutable）的区别，并举例说明。",
       "不可变类型：int、float、str、tuple，修改时会创建新对象。可变类型：list、dict、set，修改时在原对象上操作。例如 a=[1,2]; a.append(3) 不改变id，而 s='ab'; s+='c' 会创建新str。函数传参时不可变类型类似值传递，可变类型类似引用传递。",
       ["python", "基础", "数据类型"], ["backend", "fullstack"]),
    _q(2, "PY-002", "concept", "Python", "Decorators", "medium",
       "Python装饰器的原理与应用",
       "请解释Python装饰器的原理，并写一个简单的计时装饰器示例。",
       "装饰器本质是一个接收函数作为参数并返回新函数的高阶函数。通过@语法糖应用。示例：\nimport time\ndef timer(func):\n    def wrapper(*args, **kwargs):\n        start=time.time()\n        result=func(*args,**kwargs)\n        print(f'{func.__name__} took {time.time()-start:.4f}s')\n        return result\n    return wrapper\n\n@timer\ndef my_func(): pass",
       ["python", "装饰器", "高阶函数"], ["backend", "fullstack"]),
    _q(3, "PY-003", "coding", "Python", "Concurrency", "hard",
       "asyncio事件模型与多线程的选择",
       "请比较Python中asyncio和多线程在I/O密集型任务中的优劣，什么场景下选择哪个？",
       "asyncio适合高并发I/O密集型场景（如HTTP请求、数据库连接），单线程协程切换开销极小，可轻松支撑上万并发。多线程适合需要调用同步阻塞库或CPU混合型任务。asyncio难点在于需要全链路异步，一旦有阻塞调用会卡住整个事件循环。多线程受GIL限制，CPU密集型应使用multiprocessing。",
       ["python", "asyncio", "并发", "GIL"], ["backend"]),
    _q(4, "PY-004", "concept", "Python", "OOP", "medium",
       "Python中魔术方法__new__与__init__的区别",
       "请解释__new__和__init__的区别，以及__new__在单例模式中的应用。",
       "__new__是类方法，负责创建并返回实例对象，在__init__之前调用。__init__是实例方法，负责初始化已创建的实例。单例模式利用__new__：\nclass Singleton:\n    _instance=None\n    def __new__(cls,*a,**kw):\n        if not cls._instance:\n            cls._instance=super().__new__(cls)\n        return cls._instance\n\n注意__new__必须返回cls的实例，否则__init__不会被调用。",
       ["python", "OOP", "单例", "魔术方法"], ["backend", "fullstack"]),
    _q(5, "PY-005", "scenario", "Python", "Memory", "hard",
       "Python内存管理与垃圾回收机制",
       "请详细说明Python的内存管理机制，包括引用计数、标记清除和分代回收。",
       "Python内存管理三层机制：1)引用计数——每个对象有ob_refcnt字段，引用增减时更新，为0时立即释放。无法处理循环引用。2)标记清除——专为容器对象设计，从根对象出发标记可达对象，清除不可达对象。3)分代回收——将对象分三代，新对象在第一代，经过GC存活后进入下一代，代越高回收频率越低，提升效率。可通过gc模块手动控制。",
       ["python", "内存管理", "GC", "引用计数"], ["backend"]),

    # --- FastAPI (4) ---
    _q(6, "FA-001", "concept", "FastAPI", "Async", "easy",
       "FastAPI中async def与def路由的区别",
       "在FastAPI中，async def和普通def定义的路由有什么区别？",
       "async def路由运行在事件循环中，适合I/O密集型操作（数据库、HTTP调用），内部应使用异步库。普通def路由会被FastAPI放到线程池中执行，适合调用同步阻塞库。如果async def内部直接调用同步阻塞函数，会阻塞整个事件循环。选择原则：能用异步库就用async def，否则用普通def让线程池处理。",
       ["fastapi", "async", "异步"], ["backend", "fullstack"]),
    _q(7, "FA-002", "concept", "FastAPI", "Dependency", "medium",
       "FastAPI依赖注入机制",
       "请解释FastAPI的依赖注入（Dependency Injection）机制，并举例说明常见用法。",
       "FastAPI通过Depends()实现依赖注入。依赖函数的返回值会自动注入到路由参数中。常见用法：1)公共参数提取（如分页参数）；2)认证校验（如验证token后返回user）；3)数据库会话管理。依赖可以嵌套，支持yield（用于资源清理）。示例：\ndef get_db():\n    db=SessionLocal()\n    try: yield db\n    finally: db.close()\n\n@app.get('/')\ndef items(db=Depends(get_db)): ...",
       ["fastapi", "依赖注入", "Depends"], ["backend"]),
    _q(8, "FA-003", "coding", "FastAPI", "Middleware", "medium",
       "FastAPI中间件与CORS配置",
       "如何在FastAPI中添加自定义中间件和配置CORS？",
       "使用@app.middleware('http')装饰器或app.add_middleware()添加中间件。CORS通过CORSMiddleware配置：\nfrom fastapi.middleware.cors import CORSMiddleware\napp.add_middleware(\n    CORSMiddleware,\n    allow_origins=['http://localhost:3000'],\n    allow_credentials=True,\n    allow_methods=['*'],\n    allow_headers=['*'],\n)\n自定义中间件示例：\n@app.middleware('http')\nasync def log_requests(request, call_next):\n    response=await call_next(request)\n    return response",
       ["fastapi", "中间件", "CORS"], ["backend", "fullstack"]),
    _q(9, "FA-004", "scenario", "FastAPI", "Performance", "hard",
       "FastAPI性能优化策略",
       "在一个高并发的FastAPI项目中，你会采取哪些性能优化策略？",
       "1)全链路异步——使用异步数据库驱动（asyncpg/aiomysql）和异步HTTP客户端（httpx）；2)连接池——数据库和Redis使用连接池减少连接开销；3)缓存——热点数据使用Redis缓存，减少数据库查询；4)分页与字段裁剪——避免返回不必要的数据；5)后台任务——使用BackgroundTasks处理非关键路径操作（发邮件、日志）；6)Gunicorn+Uvicorn多worker部署；7)合理使用依赖注入避免重复计算；8)对CPU密集型任务使用线程池或Celery。",
       ["fastapi", "性能优化", "高并发"], ["backend"]),

    # --- JavaScript (4) ---
    _q(10, "JS-001", "concept", "JavaScript", "Scope", "easy",
       "var、let、const的区别",
       "请解释JavaScript中var、let和const的区别。",
       "var：函数作用域，存在变量提升（hoisting），可重复声明。let：块级作用域，有暂时性死区（TDZ），不可重复声明。const：块级作用域，声明时必须赋值，基本类型不可变，引用类型可修改内部属性但不可重新赋值。现代JS推荐默认使用const，需要重新赋值时用let，避免使用var。",
       ["javascript", "变量", "作用域"], ["frontend", "fullstack"]),
    _q(11, "JS-002", "concept", "JavaScript", "Async", "medium",
       "Promise与async/await的关系",
       "请解释Promise和async/await的关系，以及错误处理方式。",
       "async/await是Promise的语法糖，让异步代码看起来像同步。async函数总是返回Promise，await等待Promise resolve。错误处理：Promise用.catch()，async/await用try/catch。多个并行请求可用Promise.all()配合await。注意await只能在async函数内使用（顶层await需要ES2022）。错误冒泡：async函数中的rejected Promise如果不catch，会变成未捕获的Promise rejection。",
       ["javascript", "promise", "async"], ["frontend", "fullstack"]),
    _q(12, "JS-003", "coding", "JavaScript", "Closure", "medium",
       "JavaScript闭包及其应用",
       "请解释JavaScript闭包的概念，并写一个防抖（debounce）函数示例。",
       "闭包是函数及其词法环境的组合，内部函数可以访问外部函数的变量。防抖函数利用闭包保存定时器引用：\nfunction debounce(fn, delay) {\n  let timer = null;\n  return function(...args) {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn.apply(this, args), delay);\n  };\n}\n\n闭包常见应用：防抖节流、模块模式、柯里化、私有变量。注意闭包会持有外部变量引用，可能导致内存泄漏。",
       ["javascript", "闭包", "防抖"], ["frontend", "fullstack"]),
    _q(13, "JS-004", "scenario", "JavaScript", "EventLoop", "hard",
       "JavaScript事件循环机制详解",
       "请详细解释JavaScript的事件循环（Event Loop）机制，包括宏任务和微任务。",
       "JS是单线程，通过事件循环实现异步。执行栈清空后，先清空所有微任务（microtask）队列，再取一个宏任务（macrotask）执行，循环往复。微任务：Promise.then/catch/finally、queueMicrotask、MutationObserver。宏任务：setTimeout、setInterval、I/O、UI渲染。执行顺序：同步代码 → 微任务 → 宏任务。理解这点对分析异步执行顺序至关重要。Node.js中还有process.nextTick（优先级高于普通微任务）。",
       ["javascript", "事件循环", "宏任务", "微任务"], ["frontend", "fullstack"]),

    # --- React (4) ---
    _q(14, "RC-001", "concept", "React", "Hooks", "easy",
       "React Hooks之useState与useEffect",
       "请解释React中useState和useEffect的用法及注意事项。",
       "useState返回[state, setState]对，setState是异步的，连续调用会批量更新。useEffect处理副作用，第二个参数为依赖数组：空数组=仅挂载时执行，有依赖=依赖变化时执行，无参数=每次渲染都执行。清理函数return一个函数在组件卸载或依赖变化前执行。注意事项：不要在条件语句中调用Hooks；useEffect中异步操作要注意清理防止内存泄漏；使用函数式更新避免闭包陷阱。",
       ["react", "hooks", "useState", "useEffect"], ["frontend"]),
    _q(15, "RC-002", "concept", "React", "State", "medium",
       "React状态管理方案对比",
       "请对比React中常用的状态管理方案（Context、Redux、Zustand）。",
       "Context：React内置，适合低频更新的全局状态（主题、用户信息），高频更新会导致所有消费者重渲染。Redux：单向数据流，适合大型应用复杂状态，有完善的中间件生态和DevTools，但样板代码多。Zustand：轻量级，API简洁，无需Provider包裹，支持选择性订阅避免不必要渲染。选择原则：小型项目用Context或Zustand，大型复杂项目用Redux Toolkit，性能敏感场景用Zustand或Jotai。",
       ["react", "状态管理", "redux", "zustand"], ["frontend"]),
    _q(16, "RC-003", "coding", "React", "Performance", "medium",
       "React性能优化：useMemo与useCallback",
       "请解释useMemo和useCallback的作用，以及何时使用它们。",
       "useMemo缓存计算结果，useCallback缓存函数引用。两者都接收一个工厂函数和依赖数组。使用场景：1)缓存昂贵计算结果传给子组件；2)缓存回调函数避免子组件不必要的重渲染（需配合React.memo）。注意：不要过度使用，缓存本身有开销。如果计算简单或函数不传给优化过的子组件，不需要useMemo/useCallback。依赖数组必须完整，否则会使用过期值。",
       ["react", "性能优化", "useMemo", "useCallback"], ["frontend"]),
    _q(17, "RC-004", "scenario", "React", "Patterns", "hard",
       "React高阶组件与自定义Hooks的选择",
       "在React中，高阶组件（HOC）和自定义Hooks各有什么优劣？如何选择？",
       "HOC是接收组件返回新组件的函数，用于逻辑复用和属性增强。优点：可链式组合，适合跨组件注入props。缺点：嵌套地狱、props覆盖、ref转发问题、TypeScript类型推导复杂。自定义Hooks是React 16.8后的推荐方案，通过函数内部使用Hooks实现逻辑复用。优点：无组件嵌套、类型清晰、组合自然、DevTools可追踪。现代React开发优先选择自定义Hooks，仅在需要拦截渲染或操作DOM时考虑HOC。",
       ["react", "HOC", "自定义Hooks", "逻辑复用"], ["frontend"]),

    # --- MySQL (4) ---
    _q(18, "SQL-001", "concept", "MySQL", "Index", "easy",
       "MySQL索引类型与使用原则",
       "请说明MySQL中常见的索引类型及其使用原则。",
       "MySQL索引类型：主键索引（聚簇索引，B+Tree叶子节点存完整行数据）、唯一索引、普通索引、联合索引、全文索引。InnoDB中二级索引叶子节点存主键值，需要回表查询。使用原则：1)查询频繁的列建索引；2)联合索引遵循最左前缀原则；3)避免在索引列上使用函数或类型转换；4)覆盖索引避免回表；5)索引不是越多越好，写操作有维护成本。使用EXPLAIN分析查询计划。",
       ["mysql", "索引", "B+Tree"], ["backend"]),
    _q(19, "SQL-002", "concept", "MySQL", "Transaction", "medium",
       "MySQL事务隔离级别与MVCC",
       "请解释MySQL的四种事务隔离级别及MVCC原理。",
       "四种隔离级别：读未提交（脏读）、读已提交（不可重复读）、可重复读（幻读，MySQL默认）、串行化。InnoDB通过MVCC（多版本并发控制）实现：每行数据有隐藏的创建/删除版本号，快照读根据事务的Read View判断可见性，实现无锁读。当前读（SELECT...FOR UPDATE、UPDATE等）读最新数据并加锁。可重复读下，MVCC+间隙锁解决幻读。RR级别下快照读在事务第一次执行时建立Read View。",
       ["mysql", "事务", "MVCC", "隔离级别"], ["backend"]),
    _q(20, "SQL-003", "coding", "MySQL", "Optimization", "hard",
       "MySQL慢查询优化实战",
       "一条慢查询SQL的排查和优化流程是什么？",
       "排查流程：1)开启slow_query_log定位慢SQL；2)EXPLAIN分析执行计划，关注type（ALL/index/range/ref/eq_ref/const）、key（使用的索引）、rows（扫描行数）、Extra（Using filesort/Using temporary）；3)检查是否走索引、是否有函数操作、是否返回过多列。优化手段：1)添加合适索引，遵循最左前缀；2)改写SQL避免SELECT *、子查询改JOIN；3)分页优化用游标方案（WHERE id>last_id LIMIT n）；4)大表考虑分库分表；5)读写分离减轻主库压力。",
       ["mysql", "慢查询", "优化", "EXPLAIN"], ["backend"]),
    _q(21, "SQL-004", "scenario", "MySQL", "Lock", "hard",
       "MySQL行锁、间隙锁与死锁分析",
       "请解释MySQL InnoDB中的行锁、间隙锁和死锁，如何排查和避免死锁？",
       "InnoDB锁类型：记录锁（锁单行）、间隙锁（锁间隙，防止插入）、临键锁（记录+间隙，RR默认）。死锁：两个事务互相等待对方释放锁。排查：SHOW ENGINE INNODB STATUS查看最近一次死锁信息，分析锁持有和等待关系。避免策略：1)统一加锁顺序；2)事务尽量短小；3)使用RC隔离级别减少间隙锁；4)大事务拆小；5)必要时使用乐观锁替代悲观锁；6)设置innodb_lock_wait_timeout避免长时间等待。",
       ["mysql", "锁", "死锁", "InnoDB"], ["backend"]),

    # --- Redis (4) ---
    _q(22, "RD-001", "concept", "Redis", "DataTypes", "easy",
       "Redis五大基础数据类型及应用场景",
       "请列举Redis的五种基础数据类型及其典型应用场景。",
       "1)String：缓存、计数器、分布式锁（SETNX）；2)Hash：对象存储（用户信息）、购物车；3)List：消息队列（LPUSH/BRPOP）、最新文章列表；4)Set：标签、共同好友、抽奖；5)ZSet（Sorted Set）：排行榜、延迟队列（score为执行时间）。Redis 5.0+还有Stream（消息队列）、Bitmap（签到）、HyperLogLog（UV统计）、Geo（地理位置）。选择数据类型要平衡功能和性能。",
       ["redis", "数据类型", "缓存"], ["backend"]),
    _q(23, "RD-002", "concept", "Redis", "Persistence", "medium",
       "Redis持久化机制RDB与AOF对比",
       "请对比Redis的RDB和AOF两种持久化方式。",
       "RDB：定时将内存数据快照写入磁盘（dump.rdb），优点是文件小、恢复快，缺点是可能丢失最后一次快照后的数据。AOF：记录每个写命令到日志文件（appendonly.aof），优点是数据完整性好（可配always/everysec/no），缺点是文件大、恢复慢。生产建议同时开启：AOF用于实时数据恢复，RDB用于冷备份和快速恢复。Redis 4.0+支持混合持久化（RDB+AOF），兼顾恢复速度和数据完整性。",
       ["redis", "持久化", "RDB", "AOF"], ["backend"]),
    _q(24, "RD-003", "coding", "Redis", "Cluster", "hard",
       "Redis集群方案与数据分片",
       "请说明Redis Cluster的数据分片原理和常见集群方案。",
       "Redis Cluster使用哈希槽（hash slot）分片，共16384个槽，每个节点负责一部分。key通过CRC16计算后对16384取模确定槽位。集群最少3主3从，主节点负责读写，从节点负责故障转移。客户端可以连任意节点，节点会返回MOVED重定向。其他方案：1)主从复制（一主多从，读写分离）；2)哨兵模式（Sentinel监控自动故障转移）；3)Codis（代理层分片，透明客户端）。选择：小规模用哨兵，大规模用Cluster，历史系统可能用Codis。",
       ["redis", "集群", "分片", "高可用"], ["backend"]),
    _q(25, "RD-004", "scenario", "Redis", "CacheStrategy", "hard",
       "缓存穿透、缓存击穿、缓存雪崩的解决方案",
       "请解释缓存穿透、缓存击穿、缓存雪崩的区别及解决方案。",
       "缓存穿透：查询不存在的数据，缓存和DB都没有。解决：1)缓存空值（设短TTL）；2)布隆过滤器拦截非法请求。缓存击穿：热点key过期瞬间大量请求打到DB。解决：1)互斥锁（只放一个请求去DB，其他等待）；2)热点key永不过期，后台异步更新。缓存雪崩：大量key同时过期。解决：1)TTL加随机值避免同时过期；2)多级缓存（本地缓存+Redis）；3)限流降级保护DB。所有方案都应配合监控告警及时发现异常。",
       ["redis", "缓存", "穿透", "雪崩"], ["backend"]),

    # --- Docker (3) ---
    _q(26, "DK-001", "concept", "Docker", "Basics", "easy",
       "Docker镜像与容器的基本概念",
       "请解释Docker中镜像（Image）和容器（Container）的关系。",
       "镜像是只读模板，包含运行应用所需的所有内容（代码、运行时、库、环境变量、配置文件）。镜像是分层的，每条Dockerfile指令创建一层，层可以被复用和缓存。容器是镜像的运行实例，在镜像之上添加一个可写层。一个镜像可以创建多个容器。类比：镜像是类（class），容器是实例（instance）。容器停止后可写层仍存在，删除容器后可写层丢失。数据持久化需要挂载Volume或Bind Mount。",
       ["docker", "镜像", "容器"], ["backend", "fullstack", "devops"]),
    _q(27, "DK-002", "coding", "Docker", "Dockerfile", "medium",
       "编写高效的Dockerfile",
       "请说明如何编写高效的Dockerfile，并解释多阶段构建。",
       "高效Dockerfile原则：1)使用精简基础镜像（alpine/slim）；2)合理利用缓存——变化频率低的指令放前面（COPY依赖文件在后）；3)合并RUN指令减少层数；4)使用.dockerignore排除不必要文件。多阶段构建：\nFROM node:18 AS builder\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:alpine\nCOPY --from=builder /app/dist /usr/share/nginx/html\n\n最终镜像只含nginx和静态文件，体积大幅减小。",
       ["docker", "Dockerfile", "多阶段构建"], ["backend", "fullstack", "devops"]),
    _q(28, "DK-003", "scenario", "Docker", "Networking", "hard",
       "Docker网络模式与容器间通信",
       "请说明Docker的网络模式及容器间通信方案。",
       "Docker网络模式：1)bridge（默认）——通过docker0网桥连接，容器间通过IP通信；2)host——容器直接使用宿主机网络栈，无网络隔离；3)none——无网络；4)container——共享另一容器的网络栈。自定义bridge网络支持容器名DNS解析（容器间可用服务名通信）。Docker Compose自动创建自定义网络，服务名即主机名。生产环境可用Docker Swarm overlay网络实现跨主机通信，或配合Kubernetes的Service+CNI网络方案。",
       ["docker", "网络", "bridge", "compose"], ["backend", "devops"]),

    # --- System Design (3) ---
    _q(29, "SD-001", "scenario", "System Design", "Architecture", "hard",
       "设计一个高并发的短链系统",
       "请设计一个支撑日活千万的短链系统，包括生成、跳转和统计功能。",
       "核心流程：1)生成——发号器（Snowflake或Redis自增）生成唯一ID，Base62编码为短码（6位可表达568亿）；2)存储——MySQL存映射关系（短码→长URL），Redis缓存热点短码；3)跳转——先查Redis缓存，miss则查DB并回写缓存，302重定向（便于统计）或301（利于SEO）；4)统计——异步写入Kafka，消费写入ClickHouse做实时分析。扩展：布隆过滤器判断短码是否存在，防恶意请求；CDN加速跳转；分库分表（按短码hash分散到多库）。",
       ["系统设计", "短链", "高并发", "Base62"], ["backend"]),
    _q(30, "SD-002", "scenario", "System Design", "Architecture", "hard",
       "设计一个秒杀系统",
       "请设计一个电商秒杀系统，支撑10万人同时抢购100件商品。",
       "核心策略：1)前端——静态资源CDN，按钮防重复点击，验证码错峰；2)网关——限流（令牌桶），IP频控，黑名单；3)缓存——商品库存预热到Redis，扣减用Lua脚本保证原子性（DECR后判断>=0），库存为0后直接拒绝；4)消息队列——成功扣减库存后发MQ，异步创建订单，前端轮询或WebSocket推送结果；5)数据库——乐观锁兜底（WHERE stock>0），订单表分库分表；6)防超卖——Redis预扣减+DB乐观锁双重保障。整体思路：层层拦截，尽量不让请求到达数据库。",
       ["系统设计", "秒杀", "限流", "消息队列"], ["backend"]),
    _q(31, "SD-003", "scenario", "System Design", "Architecture", "hard",
       "设计一个分布式唯一ID生成方案",
       "请设计一个分布式系统中的全局唯一ID生成方案，对比不同方案的优劣。",
       "常见方案：1)UUID——简单但无序，不利于B+Tree索引；2)数据库自增——简单但单点瓶颈；3)号段模式——DB批量发号，每次取一段缓存在内存，用完再取，性能高且有序，美团Leaf即此方案；4)Snowflake——64位（时间戳+机器ID+序列号），有序且高性能，但依赖时钟同步，时钟回拨问题可用等待或位运算解决；5)Redis自增——简单高性能但依赖Redis可用性。生产推荐：号段模式为主+Snowflake兜底，兼顾有序性、性能和可用性。",
       ["系统设计", "分布式ID", "Snowflake", "号段"], ["backend"]),
]


class RAGService:
    """Service for RAG (question bank) operations with in-memory storage."""

    def __init__(self):
        self._questions: list[dict] = list(_QUESTION_BANK)
        self._next_id: int = 32
        self._attempts: dict[int, list[dict]] = {}  # question_id -> list of attempts
        self._documents: dict[str, dict] = {}  # doc_id -> {id, filename, chunks, upload_time}

    async def upload_document(self, filename: str, content: str) -> DocumentUploadResponse:
        """Upload and store a document in memory (backward compatibility)."""
        import uuid as _uuid
        doc_id = str(_uuid.uuid4())[:8]
        self._documents[doc_id] = {
            "id": doc_id,
            "filename": filename,
            "chunks": 1,
            "upload_time": datetime.now(),
            "content": content,
        }
        return DocumentUploadResponse(
            id=doc_id,
            filename=filename,
            chunks=1,
        )

    # ===== Public API =====

    async def match_questions(
        self,
        user_skills: list[str] | None = None,
        target_position: str | None = None,
        level: str | None = None,
        count: int = 10,
        difficulty: str | None = None,
        categories: list[str] | None = None,
    ) -> RagMatchResponse:
        """Match questions based on user profile and filters."""
        candidates = list(self._questions)

        # Filter by difficulty
        if difficulty:
            candidates = [q for q in candidates if q["difficulty"] == difficulty]

        # Filter by categories
        if categories:
            candidates = [q for q in candidates if q["category"] in categories]

        # Filter by position
        if target_position:
            pos_matches = [q for q in candidates if target_position in q["positions"]]
            if pos_matches:
                candidates = pos_matches

        # Score by tag overlap with user skills
        if user_skills:
            skills_lower = [s.lower() for s in user_skills]

            def _tag_score(q: dict) -> int:
                q_tags_lower = [t.lower() for t in q["tags"]]
                return len(set(q_tags_lower) & set(skills_lower))

            candidates.sort(key=_tag_score, reverse=True)
        else:
            random.shuffle(candidates)

        selected = candidates[:count]
        questions = [self._to_summary(q) for q in selected]

        strategy = "skill_tag_matching" if user_skills else "random_matching"
        return RagMatchResponse(questions=questions, match_strategy=strategy)

    async def get_categories(self) -> list[dict]:
        """Return category list with subcategory and count."""
        cat_map: dict[str, dict[str, int]] = {}
        for q in self._questions:
            cat = q["category"]
            sub = q.get("subcategory") or "General"
            if cat not in cat_map:
                cat_map[cat] = {}
            cat_map[cat][sub] = cat_map[cat].get(sub, 0) + 1

        result = []
        for cat, subs in cat_map.items():
            total = sum(subs.values())
            for sub, cnt in subs.items():
                result.append({
                    "category": cat,
                    "subcategory": sub,
                    "count": cnt,
                })
        # Sort by category then subcategory
        result.sort(key=lambda x: (x["category"], x["subcategory"]))
        return result

    async def get_questions(
        self,
        page: int = 1,
        page_size: int = 20,
        category: str | None = None,
        difficulty: str | None = None,
        qtype: str | None = None,
        position: str | None = None,
        user_skills: list[str] | None = None,
    ) -> dict:
        """Paginated list of questions.

        Filtering pipeline (in order):
          1. category / difficulty / qtype
          2. position (must match one of the question's `positions`, unless question has empty list)
          3. sort by tag overlap with user_skills (questions with more matching tags come first)
        """
        candidates = list(self._questions)

        if category:
            candidates = [q for q in candidates if q["category"] == category]
        if difficulty:
            candidates = [q for q in candidates if q["difficulty"] == difficulty]
        if qtype:
            candidates = [q for q in candidates if q["type"] == qtype]

        # Position filter: keep questions tagged for this position, OR general questions (empty positions list).
        if position:
            pos_filtered = [
                q for q in candidates
                if not q.get("positions") or position in q["positions"]
            ]
            if pos_filtered:
                candidates = pos_filtered

        # Sort by tag overlap with user skills (best matches first).
        if user_skills:
            skills_lower = {s.lower() for s in user_skills}
            def _tag_score(q: dict) -> int:
                q_tags_lower = {t.lower() for t in q.get("tags", [])}
                return len(q_tags_lower & skills_lower)
            candidates.sort(key=_tag_score, reverse=True)

        total = len(candidates)
        start = (page - 1) * page_size
        end = start + page_size
        page_items = candidates[start:end]

        return {
            "total": total,
            "page": page,
            "page_size": page_size,
            "items": [self._to_summary(q) for q in page_items],
        }

    async def get_question(self, question_id: int) -> QuestionDetail | None:
        """Get single question detail."""
        for q in self._questions:
            if q["id"] == question_id:
                return self._to_detail(q)
        return None

    async def score_answer(
        self,
        question_id: int,
        answer_text: str,
        duration_ms: int | None = None,
    ) -> RagAnswerResponse:
        """Score an answer using LLM against the reference answer."""
        question = None
        for q in self._questions:
            if q["id"] == question_id:
                question = q
                break

        if not question:
            raise ValueError(f"Question {question_id} not found")

        # Record attempt
        attempt_no = len(self._attempts.get(question_id, [])) + 1
        self._attempts.setdefault(question_id, []).append({
            "answer_text": answer_text,
            "duration_ms": duration_ms,
            "attempt_no": attempt_no,
            "created_at": datetime.now().isoformat(),
        })

        # Build scoring prompt (§7.3)
        prompt = self._build_scoring_prompt(question, answer_text)

        try:
            response = await llm_service.chat(prompt, temperature=0.3)
            score, feedback = self._parse_scoring_response(response)
        except Exception as e:
            print(f"LLM scoring error: {e}")
            score = self._fallback_score(answer_text, question)
            feedback = "评分服务暂时不可用，已根据回答长度给出基础评分。"

        return RagAnswerResponse(
            score=score,
            feedback=feedback,
            reference_answer=question["reference_answer"],
            attempt_no=attempt_no,
        )

    async def get_recommendations(self, user_id: str) -> list[QuestionSummary]:
        """Return recommended questions for weak areas (simplified: random hard questions)."""
        hard_questions = [q for q in self._questions if q["difficulty"] == "hard"]
        random.shuffle(hard_questions)
        selected = hard_questions[:5]
        return [self._to_summary(q) for q in selected]

    async def search_for_interview(
        self,
        position: str | None = None,
        difficulty: str | None = None,
        count: int = 5,
        skills: list[str] | None = None,
    ) -> list[str]:
        """Search for interview questions (voice service compatibility)."""
        candidates = list(self._questions)

        if position:
            pos_matches = [q for q in candidates if position in q["positions"]]
            if pos_matches:
                candidates = pos_matches

        if difficulty:
            candidates = [q for q in candidates if q["difficulty"] == difficulty]

        if skills:
            skills_lower = [s.lower() for s in skills]

            def _tag_score(q: dict) -> int:
                q_tags_lower = [t.lower() for t in q["tags"]]
                return len(set(q_tags_lower) & set(skills_lower))

            candidates.sort(key=_tag_score, reverse=True)
        else:
            random.shuffle(candidates)

        selected = candidates[:count]
        return [q["content"] for q in selected]

    async def query(self, question: str, top_k: int = 3) -> list[dict]:
        """Simple keyword-based query for backward compatibility."""
        keywords = question.lower().split()
        scored = []
        for q in self._questions:
            text = (q["title"] + " " + q["content"] + " " + " ".join(q["tags"])).lower()
            score = sum(1 for kw in keywords if kw in text)
            scored.append((score, q))

        scored.sort(key=lambda x: x[0], reverse=True)
        results = []
        for score, q in scored[:top_k]:
            results.append({
                "id": q["id"],
                "title": q["title"],
                "content": q["content"],
                "category": q["category"],
                "relevance_score": score / max(len(keywords), 1),
            })
        return results

    def update_review_status(self, question_id: int, status: str) -> bool:
        """Update review status of a question (admin)."""
        for q in self._questions:
            if q["id"] == question_id:
                q["review_status"] = status
                return True
        return False

    @property
    def question_count(self) -> int:
        return len(self._questions)

    # ===== Private helpers =====

    def _to_summary(self, q: dict) -> QuestionSummary:
        return QuestionSummary(
            id=q["id"],
            question_code=q["question_code"],
            type=QuestionType(q["type"]),
            category=q["category"],
            subcategory=q.get("subcategory"),
            difficulty=Difficulty(q["difficulty"]),
            title=q["title"],
            tags=q.get("tags", []),
            positions=q.get("positions", []),
        )

    def _to_detail(self, q: dict) -> QuestionDetail:
        return QuestionDetail(
            id=q["id"],
            question_code=q["question_code"],
            type=QuestionType(q["type"]),
            category=q["category"],
            subcategory=q.get("subcategory"),
            difficulty=Difficulty(q["difficulty"]),
            title=q["title"],
            tags=q.get("tags", []),
            positions=q.get("positions", []),
            content=q["content"],
            reference_answer=q["reference_answer"],
            review_status=q.get("review_status", "approved"),
        )

    def _build_scoring_prompt(self, question: dict, answer_text: str) -> list[dict]:
        """Build the §7.3 scoring prompt for LLM."""
        system_prompt = """你是一位专业的技术面试评分官。请根据面试题的标准答案对候选人的回答进行评分。

评分维度：
1. 正确性（40%）：核心知识点是否准确
2. 完整性（30%：是否覆盖了关键要点
3. 深度（20%）：是否有深入的理解和扩展
4. 表达清晰度（10%）：逻辑是否清晰、语言是否专业

请按以下JSON格式返回（只返回JSON，不要有其他内容）：
{
    "score": <0-100的整数>,
    "feedback": "<具体反馈，包括优点和不足，100-300字>"
}"""

        user_prompt = f"""面试题：{question['title']}

题目内容：{question['content']}

参考答案：{question['reference_answer']}

候选人回答：{answer_text}

请对候选人的回答进行评分。"""

        return [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ]

    def _parse_scoring_response(self, response: str) -> tuple[int, str]:
        """Parse LLM scoring response into (score, feedback)."""
        import json

        text = response.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[1] if "\n" in text else text[3:]
            if text.endswith("```"):
                text = text[:-3]

        try:
            data = json.loads(text)
            score = int(data.get("score", 70))
            score = max(0, min(100, score))
            feedback = data.get("feedback", "评分完成")
            return score, feedback
        except Exception:
            return 70, "评分完成，回答已记录。"

    def _fallback_score(self, answer_text: str, question: dict) -> int:
        """Simple fallback scoring based on answer length."""
        length = len(answer_text)
        if length < 50:
            return 40
        elif length < 200:
            return 60
        elif length < 500:
            return 75
        else:
            return 80


rag_service = RAGService()

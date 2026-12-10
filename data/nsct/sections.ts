// NSCT 2027 structure, from HEC's "NSCT 2027 - Framework, Design and Specification".
// Part A (MCQs, 2 hours, 50-70 questions, no negative marking):
//   Section I  (75%): 10 Computing Core courses, 7.5% each of Part A
//   Section II (25%): 3 Domain Core courses of the candidate's programme, ~8.33% each
// Part B (30 min): prompt-writing task, marked on a 5-criterion rubric.

export type SectionMeta = {
  slug: string;
  name: string;
  part: 'core' | 'domain';
  program: string | null;
  weight: number;
  description: string;
};

const core = (slug: string, name: string, description: string): SectionMeta => ({
  slug, name, part: 'core', program: null, weight: 7.5, description,
});
const domain = (program: string, slug: string, name: string, description: string): SectionMeta => ({
  slug, name, part: 'domain', program, weight: 8.33, description,
});

export const PROGRAMS = ['BS CS', 'BS SE', 'BS AI', 'BS DS', 'BS Cyber Security', 'BS IT'] as const;

export const NSCT_SECTIONS: SectionMeta[] = [
  core('programming-fundamentals', 'Programming Fundamentals',
    'Problem solving and algorithms, data types, operators and expressions, selection and loops, functions and recursion, arrays and strings, pointers, dynamic memory allocation, file I/O.'),
  core('oop', 'Object Oriented Programming',
    'Classes and objects, constructors and destructors, encapsulation, inheritance, polymorphism and virtual functions, abstract classes and interfaces, operator overloading, templates/generics, exception handling, modules and packages.'),
  core('database-systems', 'Database Systems',
    'Relational model and keys, ER modelling, normalization (1NF to BCNF), SQL DDL/DML, joins, aggregates and subqueries, indexing, transactions and ACID, concurrency control, recovery and backup, NoSQL.'),
  core('data-structures', 'Data Structures',
    'Abstract data types, complexity analysis, arrays and linked lists, stacks and queues, trees, BST, AVL and heaps, hashing, graphs and traversals, sorting and searching.'),
  core('information-security', 'Information Security',
    'CIA triad, symmetric and asymmetric cryptography, hashing and digital signatures, authentication, access control, malware, network and web attacks, risk management, cyber law and ethics.'),
  core('artificial-intelligence', 'Artificial Intelligence',
    'Intelligent agents, uninformed and informed search, A* and heuristics, CSPs, game playing (minimax, alpha-beta), knowledge representation and logic, machine learning basics, model evaluation, neural networks, NLP basics.'),
  core('computer-networks', 'Computer Networks',
    'OSI and TCP/IP layers, topologies, switching, data communication, Ethernet and LANs, IPv4 addressing and subnetting, IPv6, routing, TCP/UDP, flow and congestion control, application layer protocols.'),
  core('software-engineering', 'Software Engineering',
    'Process models, Agile and Scrum, requirements engineering, UML and design, design principles and patterns, testing levels and techniques, project management and estimation, maintenance.'),
  core('operating-systems', 'Operating Systems',
    'Processes and threads, CPU scheduling, synchronization, deadlocks, memory management, paging and page replacement, virtual memory, file systems, disk scheduling, OS security.'),
  core('analysis-of-algorithms', 'Analysis of Algorithms',
    'Asymptotic notation, recurrences and the master theorem, divide and conquer, greedy algorithms, dynamic programming, backtracking, graph algorithms, string matching, NP-completeness.'),

  domain('BS CS', 'theory-of-automata', 'Theory of Automata & Formal Languages',
    'DFA and NFA, regular expressions, pumping lemma, context-free grammars, pushdown automata, Turing machines, decidability.'),
  domain('BS CS', 'computer-architecture', 'Computer Architecture',
    'Instruction set architecture, pipelining and hazards, cache mapping and performance, memory hierarchy, number representation, CPI and performance.'),
  domain('BS CS', 'parallel-distributed-computing', 'Parallel & Distributed Computing',
    "Amdahl's law, Flynn's taxonomy, threads, OpenMP and MPI, synchronization, consistency models, CAP theorem, consensus."),

  domain('BS SE', 'software-construction', 'Software Construction & Development',
    'Coding standards, refactoring and code smells, version control, build tools, CI/CD, design patterns in code, defensive programming.'),
  domain('BS SE', 'software-quality-engineering', 'Software Quality Engineering',
    'Quality models, reviews and inspections, test design (BVA, equivalence partitioning), coverage, metrics, QA vs QC, defect management, CMMI/ISO.'),
  domain('BS SE', 'software-requirements-engineering', 'Software Requirement Engineering',
    'Elicitation, functional vs non-functional requirements, use cases and user stories, SRS, validation, traceability, prioritization, change management.'),

  domain('BS AI', 'machine-learning', 'Machine Learning',
    'Regression, classification, bias-variance, regularization, decision trees, SVM, ensembles, clustering, cross-validation, evaluation metrics.'),
  domain('BS AI', 'neural-networks-deep-learning', 'Artificial Neural Networks & Deep Learning',
    'Perceptron, activation functions, backpropagation, optimizers, CNNs, RNNs and LSTMs, attention and transformers, regularization and dropout.'),
  domain('BS AI', 'nlp', 'Natural Language Processing',
    'Tokenization, stemming and lemmatization, n-grams, TF-IDF, word embeddings, POS tagging, NER, sequence models, LLM basics.'),

  domain('BS DS', 'data-mining', 'Data Mining',
    'Preprocessing, association rules (support, confidence, lift), classification, clustering, outlier detection, evaluation.'),
  domain('BS DS', 'data-visualization', 'Data Visualization',
    'Chart selection, perception principles, colour, dashboards, misleading charts, visualization tools.'),
  domain('BS DS', 'big-data-analytics', 'Big Data Analytics',
    'The 5 Vs, HDFS, MapReduce, Spark RDDs and DataFrames, NoSQL stores, stream processing, data lakes.'),

  domain('BS Cyber Security', 'network-security', 'Network Security',
    'Firewalls, IDS/IPS, VPN and IPsec, TLS, wireless security, DoS, network attacks and defences.'),
  domain('BS Cyber Security', 'secure-software-design', 'Secure Software Design & Development',
    'Secure SDLC, threat modelling (STRIDE), OWASP Top 10, input validation, secure coding, least privilege.'),
  domain('BS Cyber Security', 'digital-forensics', 'Digital Forensics',
    'Forensic process, chain of custody, imaging and hashing, file system artefacts, memory forensics, log analysis, anti-forensics.'),

  domain('BS IT', 'web-technologies', 'Web Technologies',
    'HTML, CSS, JavaScript and the DOM, HTTP, REST, cookies and sessions, frontend frameworks, server-side development, web security basics.'),
  domain('BS IT', 'db-administration', 'DB Administration & Management',
    'Users, roles and privileges, backup and recovery, performance tuning, indexing, replication, monitoring.'),
  domain('BS IT', 'system-network-administration', 'System & Network Administration',
    'Linux administration, users and permissions, services, DNS and DHCP, scripting, monitoring, virtualization.'),
];

export const NSCT_COURSE = {
  code: 'NSCT-2027',
  title: 'National Skills Competency Test (NSCT) Preparation',
  description:
    "Preparation for HEC's National Skills Competency Test for BS computing programmes. Part A has 50 to 70 MCQs in 2 hours " +
    '(Section I: 10 Computing Core courses, 75%; Section II: 3 Domain Core courses of your programme, 25%; no negative marking). ' +
    'Part B is a 30 minute prompt-writing task. Practise each section at easy, medium and hard level, then take full mock tests.',
};

export const NSCT_GENERAL_RESOURCES = [
  {
    title: 'HEC: NSCT 2027 Framework, Design and Specification (official PDF)',
    kind: 'pdf' as const,
    url: 'https://www.hec.gov.pk/english/HECAnnouncements/Documents/NSCT/NSCT%202027%20-%20%20Framework%2c%20Design%20and%20Specification.pdf',
    content: 'The official test specification: structure, course list per programme, cognitive levels and the Part B rubric.',
  },
  {
    title: 'NSCT Prep (external practice site)',
    kind: 'link' as const,
    url: 'https://www.nsctprep.dev/',
    content: 'Community practice site with syllabus breakdowns and quizzes.',
  },
  {
    title: 'How the NSCT is structured and how to use this course',
    kind: 'note' as const,
    url: null,
    content: [
      'Part A: Multiple choice (2 hours, 50 to 70 questions, four options each, equal marks, no negative marking, no calculator).',
      '  Section I, Computing Core (75%): Programming Fundamentals, OOP, Database Systems, Data Structures, Information Security, Artificial Intelligence, Computer Networks, Software Engineering, Operating Systems, Analysis of Algorithms.',
      '  Section II, Domain Core (25%): the three courses of your programme (e.g. BS CS: Theory of Automata, Computer Architecture, Parallel & Distributed Computing).',
      '  Cognitive mix: Understand 25%, Apply 30%, Analyze 25%, Evaluate 20%.',
      '',
      'Part B: Prompt writing (30 minutes, 100 marks). You write one 300 to 600 word prompt for an AI assistant about a real-world scenario. The prompt is marked on: knowledge application and abstraction (20), problem identification and formulation (25), design and evaluation (25), tools, techniques and limitations (20), prompt craft and verifiability (10).',
      'Bands: 80-100 Distinguished, 65-79 Proficient, 50-64 Competent, below 50 Not yet competent.',
      '',
      'Suggested plan:',
      '1. Read each section\'s study guide and take an easy practice set per section.',
      '2. Move to medium and hard sets for your weakest sections (see My Progress).',
      '3. Take a full mock test every week under the 2 hour timer and review every wrong answer.',
      '4. For Part B, practise writing structured prompts: context, goal, constraints, steps, output format and how to verify the answer.',
    ].join('\n'),
  },
];
